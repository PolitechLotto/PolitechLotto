import uuid
from unittest.mock import AsyncMock, call

import pytest

from wallet.connectors.models import LeaderboardEntry, LeaderboardSort, TransactionType
from wallet.exceptions import (
    DuplicateTransaction,
    InsufficientBalance,
    InvalidDateRange,
    TooManyUserIds,
    WalletNotFound,
)
from wallet.handlers.handlers_v1 import (
    BalanceChangeResponse,
    LeaderboardEntryResponse,
    LeaderboardResponse,
    MyWalletResponse,
    TransactionResponse,
    TransactionsPageResponse,
    WalletResponse,
    adjust_wallet_handler,
    charge_wallet_handler,
    get_leaderboard_handler,
    get_my_wallet_handler,
    get_wallet_handler,
    get_wallets_handler,
    list_transactions_handler,
)

from .factories import NOW, USER_ID, make_transaction, make_wallet

ADMIN_ID = uuid.UUID(int=99)
REFERENCE_ID = uuid.UUID(int=7)


async def test_get_wallet() -> None:
    database = AsyncMock()
    database.get_wallet.return_value = make_wallet()

    result = await get_wallet_handler(database, USER_ID)

    assert result == WalletResponse(user_id=USER_ID, balance=100, total_won=40)
    database.get_wallet.assert_awaited_once_with(USER_ID)


async def test_get_my_wallet() -> None:
    database = AsyncMock()
    database.get_wallet.return_value = make_wallet()

    result = await get_my_wallet_handler(database, USER_ID)

    assert result == MyWalletResponse(
        user_id=USER_ID, balance=100, total_won=40, updated_at=NOW
    )


@pytest.mark.parametrize("handler", [get_wallet_handler, get_my_wallet_handler])
async def test_get_wallet_not_found(handler: object) -> None:
    database = AsyncMock()
    database.get_wallet.return_value = None

    with pytest.raises(WalletNotFound):
        await handler(database, USER_ID)  # type: ignore[operator]


async def test_get_wallets_deduplicates_ids() -> None:
    other = uuid.UUID(int=2)
    database = AsyncMock()
    database.get_wallets.return_value = [make_wallet()]

    result = await get_wallets_handler(database, [USER_ID, other, USER_ID])

    assert result == [WalletResponse(user_id=USER_ID, balance=100, total_won=40)]
    database.get_wallets.assert_awaited_once_with([USER_ID, other])


async def test_get_wallets_empty() -> None:
    database = AsyncMock()

    assert await get_wallets_handler(database, []) == []
    database.get_wallets.assert_not_awaited()


async def test_get_wallets_allows_200_ids() -> None:
    database = AsyncMock()
    database.get_wallets.return_value = []

    await get_wallets_handler(database, [uuid.UUID(int=i) for i in range(200)])

    database.get_wallets.assert_awaited_once()


async def test_get_wallets_too_many_ids() -> None:
    database = AsyncMock()

    with pytest.raises(TooManyUserIds):
        await get_wallets_handler(database, [uuid.UUID(int=i) for i in range(201)])
    database.get_wallets.assert_not_awaited()


async def test_list_transactions() -> None:
    transaction = make_transaction()
    database = AsyncMock()
    database.list_transactions.return_value = ([transaction], 1)

    result = await list_transactions_handler(
        database, USER_ID, TransactionType.PURCHASE, NOW, NOW, limit=10, offset=5
    )

    assert result == TransactionsPageResponse(
        items=[TransactionResponse.model_validate(transaction)], total=1
    )
    database.list_transactions.assert_awaited_once_with(
        user_id=USER_ID,
        transaction_type=TransactionType.PURCHASE,
        created_from=NOW,
        created_to=NOW,
        limit=10,
        offset=5,
    )


async def test_list_transactions_from_after_to() -> None:
    database = AsyncMock()

    with pytest.raises(InvalidDateRange):
        await list_transactions_handler(
            database,
            USER_ID,
            None,
            NOW.replace(day=21),
            NOW,
            limit=10,
            offset=0,
        )
    database.list_transactions.assert_not_awaited()


async def test_leaderboard_for_guest() -> None:
    entry = LeaderboardEntry(rank=1, user_id=USER_ID, balance=100, total_won=40)
    database = AsyncMock()
    database.list_leaderboard.return_value = ([entry], 1)

    result = await get_leaderboard_handler(
        database, None, LeaderboardSort.TOTAL_WON, limit=50, offset=0
    )

    assert result == LeaderboardResponse(
        items=[
            LeaderboardEntryResponse(rank=1, user_id=USER_ID, balance=100, total_won=40)
        ],
        total=1,
        my_rank=None,
    )
    database.get_user_rank.assert_not_awaited()


async def test_leaderboard_for_logged_in_caller() -> None:
    database = AsyncMock()
    database.list_leaderboard.return_value = ([], 10)
    database.get_user_rank.return_value = 4

    result = await get_leaderboard_handler(
        database, USER_ID, LeaderboardSort.BALANCE, limit=5, offset=5
    )

    assert result.my_rank == 4
    database.list_leaderboard.assert_awaited_once_with(LeaderboardSort.BALANCE, 5, 5)
    database.get_user_rank.assert_awaited_once_with(USER_ID, LeaderboardSort.BALANCE)


async def test_adjust_wallet_publishes_event() -> None:
    transaction = make_transaction(
        amount=25, balance_after=125, type=TransactionType.ADMIN_ADJUSTMENT
    )
    database = AsyncMock()
    database.apply_transaction.return_value = (make_wallet(balance=125), transaction)
    broker = AsyncMock()

    result = await adjust_wallet_handler(
        database, broker, ADMIN_ID, USER_ID, 25, "Bonus for the contest."
    )

    assert result == BalanceChangeResponse(
        balance=125, transaction=TransactionResponse.model_validate(transaction)
    )
    database.apply_transaction.assert_awaited_once_with(
        user_id=USER_ID, amount=25, transaction_type=TransactionType.ADMIN_ADJUSTMENT
    )
    broker.publish.assert_awaited_once_with(
        "wallet.adjusted",
        {
            "user_id": str(USER_ID),
            "admin_id": str(ADMIN_ID),
            "amount": 25,
            "transaction_id": str(transaction.id),
            "description": "Bonus for the contest.",
        },
    )


async def test_adjust_wallet_broker_failure_does_not_fail_the_request() -> None:
    database = AsyncMock()
    database.apply_transaction.return_value = (make_wallet(), make_transaction())
    broker = AsyncMock()
    broker.publish.side_effect = ConnectionError

    result = await adjust_wallet_handler(database, broker, ADMIN_ID, USER_ID, 5, "x")

    assert result.balance == 100


@pytest.mark.parametrize("error", [WalletNotFound, InsufficientBalance])
async def test_adjust_wallet_errors_do_not_publish(error: type[Exception]) -> None:
    database = AsyncMock()
    database.apply_transaction.side_effect = error
    broker = AsyncMock()

    with pytest.raises(error):
        await adjust_wallet_handler(database, broker, ADMIN_ID, USER_ID, -5, "x")
    broker.publish.assert_not_awaited()


async def test_charge_wallet() -> None:
    transaction = make_transaction(reference_id=REFERENCE_ID)
    database = AsyncMock()
    database.get_transaction_by_reference.return_value = None
    database.apply_transaction.return_value = (make_wallet(balance=90), transaction)

    result = await charge_wallet_handler(database, USER_ID, 10, REFERENCE_ID)

    assert result == BalanceChangeResponse(
        balance=90, transaction=TransactionResponse.model_validate(transaction)
    )
    database.get_transaction_by_reference.assert_awaited_once_with(
        REFERENCE_ID, TransactionType.PURCHASE
    )
    database.apply_transaction.assert_awaited_once_with(
        user_id=USER_ID,
        amount=-10,
        transaction_type=TransactionType.PURCHASE,
        reference_id=REFERENCE_ID,
    )


async def test_charge_wallet_twice_returns_the_first_purchase() -> None:
    transaction = make_transaction(reference_id=REFERENCE_ID)
    database = AsyncMock()
    database.get_transaction_by_reference.return_value = transaction
    database.get_wallet.return_value = make_wallet(balance=90)

    result = await charge_wallet_handler(database, USER_ID, 10, REFERENCE_ID)

    assert result.transaction.id == transaction.id
    assert result.balance == 90
    database.apply_transaction.assert_not_awaited()


async def test_charge_wallet_concurrent_duplicate_returns_the_first_purchase() -> None:
    transaction = make_transaction(reference_id=REFERENCE_ID)
    database = AsyncMock()
    database.get_transaction_by_reference.side_effect = [None, transaction]
    database.apply_transaction.side_effect = DuplicateTransaction
    database.get_wallet.return_value = make_wallet(balance=90)

    result = await charge_wallet_handler(database, USER_ID, 10, REFERENCE_ID)

    assert result.transaction.id == transaction.id
    assert (
        database.get_transaction_by_reference.await_args_list
        == [call(REFERENCE_ID, TransactionType.PURCHASE)] * 2
    )


@pytest.mark.parametrize("error", [WalletNotFound, InsufficientBalance])
async def test_charge_wallet_errors(error: type[Exception]) -> None:
    database = AsyncMock()
    database.get_transaction_by_reference.return_value = None
    database.apply_transaction.side_effect = error

    with pytest.raises(error):
        await charge_wallet_handler(database, USER_ID, 10, REFERENCE_ID)
