import uuid
from typing import Any, Self
from unittest.mock import MagicMock

import pytest
from sqlalchemy.dialects import postgresql
from sqlalchemy.exc import IntegrityError

from wallet.connectors.db import Database
from wallet.connectors.models import (
    LeaderboardEntry,
    LeaderboardSort,
    Transaction,
    TransactionType,
)
from wallet.exceptions import DuplicateTransaction, InsufficientBalance, WalletNotFound

from .factories import NOW, USER_ID, make_transaction, make_wallet


class FakeSession:
    """Records executed statements and returns canned results, in order."""

    def __init__(self, *results: Any, flush_error: Exception | None = None) -> None:
        self.statements: list[Any] = []
        self.added: list[Any] = []
        self.began = False
        self._results = list(results)
        self._flush_error = flush_error

    async def __aenter__(self) -> Self:
        return self

    async def __aexit__(self, *_: object) -> None:
        return None

    def begin(self) -> Self:
        self.began = True
        return self

    async def execute(self, statement: Any) -> MagicMock:
        self.statements.append(statement)
        value = self._results.pop(0) if self._results else None
        result = MagicMock()
        result.scalar_one_or_none.return_value = value
        result.scalar_one.return_value = value
        result.scalars.return_value.all.return_value = value
        result.all.return_value = value
        return result

    def add(self, instance: Any) -> None:
        self.added.append(instance)

    async def flush(self) -> None:
        if self._flush_error is not None:
            raise self._flush_error


def compile_sql(statement: Any) -> str:
    sql = str(
        statement.compile(
            dialect=postgresql.dialect(), compile_kwargs={"literal_binds": True}
        )
    )
    return " ".join(sql.split())


def make_database(session: FakeSession) -> Database:
    return Database(session_factory=lambda: session)  # type: ignore[arg-type,return-value]


async def test_get_wallet() -> None:
    wallet = make_wallet()
    session = FakeSession(wallet)

    assert await make_database(session).get_wallet(USER_ID) is wallet
    assert compile_sql(session.statements[0]).endswith(
        f"WHERE wallets.user_id = '{USER_ID}'"
    )


async def test_get_wallets() -> None:
    other = uuid.UUID(int=2)
    session = FakeSession([make_wallet()])

    await make_database(session).get_wallets([USER_ID, other])

    sql = compile_sql(session.statements[0])
    assert f"WHERE wallets.user_id IN ('{USER_ID}', '{other}')" in sql
    assert sql.endswith("ORDER BY wallets.user_id ASC")


async def test_list_transactions_without_filters() -> None:
    transactions = [make_transaction()]
    session = FakeSession(1, transactions)

    result = await make_database(session).list_transactions(
        USER_ID, None, None, None, limit=10, offset=20
    )

    assert result == (transactions, 1)
    count_sql, page_sql = (compile_sql(s) for s in session.statements)
    assert count_sql == (
        "SELECT count(*) AS count_1 FROM transactions"
        f" WHERE transactions.user_id = '{USER_ID}'"
    )
    assert page_sql.endswith(
        f"WHERE transactions.user_id = '{USER_ID}'"
        " ORDER BY transactions.created_at DESC, transactions.id DESC"
        " LIMIT 10 OFFSET 20"
    )


async def test_list_transactions_with_filters() -> None:
    session = FakeSession(0, [])

    await make_database(session).list_transactions(
        USER_ID, TransactionType.PRIZE, NOW, NOW, limit=50, offset=0
    )

    for statement in session.statements:
        sql = compile_sql(statement)
        assert "transactions.type = 'prize'" in sql
        assert "transactions.created_at >= '2026-11-20 18:00:00+00:00'" in sql
        assert "transactions.created_at <= '2026-11-20 18:00:00+00:00'" in sql


@pytest.mark.parametrize(
    ("sort", "column"),
    [
        (LeaderboardSort.TOTAL_WON, "wallets.total_won"),
        (LeaderboardSort.BALANCE, "wallets.balance"),
    ],
)
async def test_list_leaderboard(sort: LeaderboardSort, column: str) -> None:
    row = MagicMock(rank=1, user_id=USER_ID, balance=100, total_won=40)
    session = FakeSession(1, [row])

    entries, total = await make_database(session).list_leaderboard(sort, 10, 5)

    assert total == 1
    assert entries == [
        LeaderboardEntry(rank=1, user_id=USER_ID, balance=100, total_won=40)
    ]
    page_sql = compile_sql(session.statements[1])
    assert f"rank() OVER (ORDER BY {column} DESC) AS rank" in page_sql
    assert page_sql.endswith(
        "ORDER BY ranked_wallets.rank ASC, ranked_wallets.user_id ASC LIMIT 10 OFFSET 5"
    )


async def test_get_user_rank() -> None:
    session = FakeSession(3)

    rank = await make_database(session).get_user_rank(USER_ID, LeaderboardSort.BALANCE)

    assert rank == 3
    sql = compile_sql(session.statements[0])
    assert "rank() OVER (ORDER BY wallets.balance DESC)" in sql
    assert sql.endswith(f"WHERE ranked_wallets.user_id = '{USER_ID}'")


async def test_get_transaction_by_reference() -> None:
    reference_id = uuid.UUID(int=7)
    transaction = make_transaction()
    session = FakeSession(transaction)

    result = await make_database(session).get_transaction_by_reference(
        reference_id, TransactionType.PURCHASE
    )

    assert result is transaction
    assert compile_sql(session.statements[0]).endswith(
        f"WHERE transactions.reference_id = '{reference_id}'"
        " AND transactions.type = 'purchase'"
    )


async def test_apply_transaction_locks_wallet_and_records_transaction() -> None:
    wallet = make_wallet(balance=100, total_won=40)
    reference_id = uuid.UUID(int=7)
    session = FakeSession(wallet)

    result_wallet, transaction = await make_database(session).apply_transaction(
        USER_ID, -30, TransactionType.PURCHASE, reference_id
    )

    assert session.began
    assert compile_sql(session.statements[0]).endswith("FOR UPDATE")
    assert result_wallet is wallet
    assert (wallet.balance, wallet.total_won) == (70, 40)
    assert wallet.updated_at > NOW
    assert session.added == [transaction]
    assert isinstance(transaction, Transaction)
    assert transaction.user_id == USER_ID
    assert transaction.amount == -30
    assert transaction.balance_after == 70
    assert transaction.type == TransactionType.PURCHASE
    assert transaction.reference_id == reference_id
    assert transaction.created_at == wallet.updated_at


async def test_apply_transaction_without_reference_references_itself() -> None:
    session = FakeSession(make_wallet())

    _, transaction = await make_database(session).apply_transaction(
        USER_ID, 5, TransactionType.ADMIN_ADJUSTMENT
    )

    assert transaction.reference_id == transaction.id


async def test_apply_transaction_prize_adds_to_total_won() -> None:
    wallet = make_wallet(balance=100, total_won=40)

    await make_database(FakeSession(wallet)).apply_transaction(
        USER_ID, 50, TransactionType.PRIZE, uuid.uuid4()
    )

    assert (wallet.balance, wallet.total_won) == (150, 90)


async def test_apply_transaction_positive_adjustment_does_not_add_to_total_won() -> (
    None
):
    wallet = make_wallet(balance=100, total_won=40)

    await make_database(FakeSession(wallet)).apply_transaction(
        USER_ID, 50, TransactionType.ADMIN_ADJUSTMENT
    )

    assert (wallet.balance, wallet.total_won) == (150, 40)


async def test_apply_transaction_wallet_not_found() -> None:
    session = FakeSession(None)

    with pytest.raises(WalletNotFound):
        await make_database(session).apply_transaction(
            USER_ID, 5, TransactionType.ADMIN_ADJUSTMENT
        )
    assert session.added == []


async def test_apply_transaction_balance_below_zero() -> None:
    wallet = make_wallet(balance=10)
    session = FakeSession(wallet)

    with pytest.raises(InsufficientBalance):
        await make_database(session).apply_transaction(
            USER_ID, -11, TransactionType.PURCHASE, uuid.uuid4()
        )
    assert wallet.balance == 10
    assert session.added == []


async def test_apply_transaction_to_exactly_zero() -> None:
    wallet = make_wallet(balance=10)

    _, transaction = await make_database(FakeSession(wallet)).apply_transaction(
        USER_ID, -10, TransactionType.PURCHASE, uuid.uuid4()
    )

    assert wallet.balance == transaction.balance_after == 0


async def test_apply_transaction_duplicate_reference() -> None:
    error = IntegrityError("INSERT", {}, Exception("duplicate key"))
    session = FakeSession(make_wallet(), flush_error=error)

    with pytest.raises(DuplicateTransaction):
        await make_database(session).apply_transaction(
            USER_ID, -10, TransactionType.PURCHASE, uuid.uuid4()
        )
