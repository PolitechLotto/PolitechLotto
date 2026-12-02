import logging
import uuid
from collections.abc import Sequence
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict

from wallet.connectors.broker import MessageBroker
from wallet.connectors.db import Database
from wallet.connectors.models import (
    LeaderboardSort,
    Transaction,
    TransactionType,
    Wallet,
)
from wallet.exceptions import (
    DuplicateTransaction,
    InvalidDateRange,
    TooManyUserIds,
    WalletNotFound,
)

logger = logging.getLogger(__name__)

MAX_USER_IDS = 200
WALLET_ADJUSTED_EVENT = "wallet.adjusted"


class WalletResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    user_id: uuid.UUID
    balance: int
    total_won: int


class MyWalletResponse(WalletResponse):
    updated_at: datetime


class TransactionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    created_at: datetime
    amount: int
    balance_after: int
    type: TransactionType
    reference_id: uuid.UUID


class TransactionsPageResponse(BaseModel):
    items: list[TransactionResponse]
    total: int


class BalanceChangeResponse(BaseModel):
    balance: int
    transaction: TransactionResponse


class LeaderboardEntryResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    rank: int
    user_id: uuid.UUID
    balance: int
    total_won: int


class LeaderboardResponse(BaseModel):
    items: list[LeaderboardEntryResponse]
    total: int
    my_rank: int | None


async def get_wallet_handler(database: Database, user_id: uuid.UUID) -> WalletResponse:
    return WalletResponse.model_validate(await _get_wallet(database, user_id))


async def get_my_wallet_handler(
    database: Database, user_id: uuid.UUID
) -> MyWalletResponse:
    return MyWalletResponse.model_validate(await _get_wallet(database, user_id))


async def get_wallets_handler(
    database: Database, user_ids: Sequence[uuid.UUID]
) -> list[WalletResponse]:
    """Wallets of the given users. Users without a wallet are left out."""
    unique_ids = list(dict.fromkeys(user_ids))
    if len(unique_ids) > MAX_USER_IDS:
        raise TooManyUserIds
    if not unique_ids:
        return []
    wallets = await database.get_wallets(unique_ids)
    return [WalletResponse.model_validate(wallet) for wallet in wallets]


async def list_transactions_handler(
    database: Database,
    user_id: uuid.UUID,
    transaction_type: TransactionType | None,
    created_from: datetime | None,
    created_to: datetime | None,
    limit: int,
    offset: int,
) -> TransactionsPageResponse:
    if created_from and created_to and created_from > created_to:
        raise InvalidDateRange
    transactions, total = await database.list_transactions(
        user_id=user_id,
        transaction_type=transaction_type,
        created_from=created_from,
        created_to=created_to,
        limit=limit,
        offset=offset,
    )
    return TransactionsPageResponse(
        items=[TransactionResponse.model_validate(item) for item in transactions],
        total=total,
    )


async def get_leaderboard_handler(
    database: Database,
    caller_id: uuid.UUID | None,
    sort: LeaderboardSort,
    limit: int,
    offset: int,
) -> LeaderboardResponse:
    entries, total = await database.list_leaderboard(sort, limit, offset)
    my_rank = (
        await database.get_user_rank(caller_id, sort) if caller_id is not None else None
    )
    return LeaderboardResponse(
        items=[LeaderboardEntryResponse.model_validate(entry) for entry in entries],
        total=total,
        my_rank=my_rank,
    )


async def adjust_wallet_handler(
    database: Database,
    broker: MessageBroker,
    admin_id: uuid.UUID,
    user_id: uuid.UUID,
    amount: int,
    description: str,
) -> BalanceChangeResponse:
    """Adds or removes points. The transaction references itself: the admin service
    logs the action with the wallet's user_id as its target."""
    wallet, transaction = await database.apply_transaction(
        user_id=user_id,
        amount=amount,
        transaction_type=TransactionType.ADMIN_ADJUSTMENT,
    )
    await _publish(
        broker,
        WALLET_ADJUSTED_EVENT,
        {
            "user_id": str(user_id),
            "admin_id": str(admin_id),
            "amount": amount,
            "transaction_id": str(transaction.id),
            "description": description,
        },
    )
    return _balance_change(wallet.balance, transaction)


async def charge_wallet_handler(
    database: Database, user_id: uuid.UUID, amount: int, reference_id: uuid.UUID
) -> BalanceChangeResponse:
    """Pays for a coupon. Safe to call twice: a coupon is charged at most once, and a
    repeated call returns the first purchase."""
    existing = await database.get_transaction_by_reference(
        reference_id, TransactionType.PURCHASE
    )
    if existing is None:
        try:
            wallet, transaction = await database.apply_transaction(
                user_id=user_id,
                amount=-amount,
                transaction_type=TransactionType.PURCHASE,
                reference_id=reference_id,
            )
        except DuplicateTransaction:
            # A concurrent call charged this coupon first.
            existing = await database.get_transaction_by_reference(
                reference_id, TransactionType.PURCHASE
            )
            if existing is None:
                raise
        else:
            return _balance_change(wallet.balance, transaction)

    current = await _get_wallet(database, existing.user_id)
    return _balance_change(current.balance, existing)


async def _get_wallet(database: Database, user_id: uuid.UUID) -> Wallet:
    wallet = await database.get_wallet(user_id)
    if wallet is None:
        raise WalletNotFound
    return wallet


def _balance_change(balance: int, transaction: Transaction) -> BalanceChangeResponse:
    return BalanceChangeResponse(
        balance=balance, transaction=TransactionResponse.model_validate(transaction)
    )


async def _publish(broker: MessageBroker, event: str, payload: dict[str, Any]) -> None:
    """The balance is already changed, so a broker failure must not fail the request."""
    try:
        await broker.publish(event, payload)
    except Exception:
        logger.exception("Failed to publish %s: %s", event, payload)
