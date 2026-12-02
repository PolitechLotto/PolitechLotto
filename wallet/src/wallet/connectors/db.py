import os
import uuid
from collections.abc import Sequence
from datetime import UTC, datetime
from typing import Any

from sqlalchemy import Select, Subquery, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from wallet.exceptions import DuplicateTransaction, InsufficientBalance, WalletNotFound

from .models import (
    LeaderboardEntry,
    LeaderboardSort,
    Transaction,
    TransactionType,
    Wallet,
)

DEFAULT_DATABASE_URL = "postgresql+asyncpg://wallet:wallet@localhost:5432/wallet"


def create_session_factory(url: str | None = None) -> async_sessionmaker[AsyncSession]:
    engine = create_async_engine(
        url or os.environ.get("DATABASE_URL", DEFAULT_DATABASE_URL)
    )
    return async_sessionmaker(engine, expire_on_commit=False)


class Database:
    def __init__(
        self, session_factory: async_sessionmaker[AsyncSession] | None = None
    ) -> None:
        self._session_factory = session_factory or create_session_factory()

    async def get_wallet(self, user_id: uuid.UUID) -> Wallet | None:
        async with self._session_factory() as session:
            result = await session.execute(
                select(Wallet).where(Wallet.user_id == user_id)
            )
            return result.scalar_one_or_none()

    async def get_wallets(self, user_ids: Sequence[uuid.UUID]) -> Sequence[Wallet]:
        async with self._session_factory() as session:
            result = await session.execute(
                select(Wallet)
                .where(Wallet.user_id.in_(user_ids))
                .order_by(Wallet.user_id.asc())
            )
            return result.scalars().all()

    async def list_transactions(
        self,
        user_id: uuid.UUID,
        transaction_type: TransactionType | None,
        created_from: datetime | None,
        created_to: datetime | None,
        limit: int,
        offset: int,
    ) -> tuple[Sequence[Transaction], int]:
        """A page of the user's transactions, newest first, and their total count."""
        filters = (user_id, transaction_type, created_from, created_to)
        count_query = _filter_transactions(
            select(func.count()).select_from(Transaction), *filters
        )
        page_query = (
            _filter_transactions(select(Transaction), *filters)
            .order_by(Transaction.created_at.desc(), Transaction.id.desc())
            .limit(limit)
            .offset(offset)
        )

        async with self._session_factory() as session:
            total = (await session.execute(count_query)).scalar_one()
            transactions = (await session.execute(page_query)).scalars().all()
        return transactions, total

    async def list_leaderboard(
        self, sort: LeaderboardSort, limit: int, offset: int
    ) -> tuple[list[LeaderboardEntry], int]:
        """A page of the ranking and the number of ranked wallets. Equal values share
        a rank, as in `RANK()`."""
        ranked = _ranked_wallets(sort)
        page_query = (
            select(ranked)
            .order_by(ranked.c.rank.asc(), ranked.c.user_id.asc())
            .limit(limit)
            .offset(offset)
        )
        count_query = select(func.count()).select_from(Wallet)

        async with self._session_factory() as session:
            total = (await session.execute(count_query)).scalar_one()
            rows = (await session.execute(page_query)).all()
        entries = [
            LeaderboardEntry(
                rank=row.rank,
                user_id=row.user_id,
                balance=row.balance,
                total_won=row.total_won,
            )
            for row in rows
        ]
        return entries, total

    async def get_user_rank(
        self, user_id: uuid.UUID, sort: LeaderboardSort
    ) -> int | None:
        """None when the user has no wallet."""
        ranked = _ranked_wallets(sort)
        query = select(ranked.c.rank).where(ranked.c.user_id == user_id)

        async with self._session_factory() as session:
            return (await session.execute(query)).scalar_one_or_none()

    async def get_transaction_by_reference(
        self, reference_id: uuid.UUID, transaction_type: TransactionType
    ) -> Transaction | None:
        query = select(Transaction).where(
            Transaction.reference_id == reference_id,
            Transaction.type == transaction_type,
        )
        async with self._session_factory() as session:
            return (await session.execute(query)).scalar_one_or_none()

    async def apply_transaction(
        self,
        user_id: uuid.UUID,
        amount: int,
        transaction_type: TransactionType,
        reference_id: uuid.UUID | None = None,
    ) -> tuple[Wallet, Transaction]:
        """Changes the balance by `amount` and records the transaction, in one database
        transaction. The wallet row is locked, so concurrent changes cannot overdraw it.

        Without `reference_id`, the transaction references itself.
        """
        now = datetime.now(UTC)
        lock_query = select(Wallet).where(Wallet.user_id == user_id).with_for_update()

        async with self._session_factory() as session, session.begin():
            wallet = (await session.execute(lock_query)).scalar_one_or_none()
            if wallet is None:
                raise WalletNotFound
            balance_after = wallet.balance + amount
            if balance_after < 0:
                raise InsufficientBalance

            wallet.balance = balance_after
            if transaction_type == TransactionType.PRIZE:
                wallet.total_won += amount
            wallet.updated_at = now

            transaction_id = uuid.uuid4()
            transaction = Transaction(
                id=transaction_id,
                user_id=user_id,
                amount=amount,
                balance_after=balance_after,
                type=transaction_type,
                reference_id=reference_id or transaction_id,
                created_at=now,
            )
            session.add(transaction)
            try:
                await session.flush()
            except IntegrityError as error:
                raise DuplicateTransaction from error
        return wallet, transaction


def _ranked_wallets(sort: LeaderboardSort) -> Subquery:
    column = Wallet.balance if sort == LeaderboardSort.BALANCE else Wallet.total_won
    return select(
        func.rank().over(order_by=column.desc()).label("rank"),
        Wallet.user_id,
        Wallet.balance,
        Wallet.total_won,
    ).subquery("ranked_wallets")


def _filter_transactions[Q: Select[Any]](
    query: Q,
    user_id: uuid.UUID,
    transaction_type: TransactionType | None,
    created_from: datetime | None,
    created_to: datetime | None,
) -> Q:
    query = query.where(Transaction.user_id == user_id)
    if transaction_type is not None:
        query = query.where(Transaction.type == transaction_type)
    if created_from is not None:
        query = query.where(Transaction.created_at >= created_from)
    if created_to is not None:
        query = query.where(Transaction.created_at <= created_to)
    return query
