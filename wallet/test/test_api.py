import uuid
from collections.abc import AsyncIterator
from datetime import UTC, datetime
from typing import Any
from unittest.mock import AsyncMock, MagicMock

import httpx
import pytest

from wallet.connectors import get_broker, get_database
from wallet.connectors.models import LeaderboardSort, TransactionType
from wallet.exceptions import (
    InsufficientBalance,
    InvalidDateRange,
    TooManyUserIds,
    WalletNotFound,
)
from wallet.handlers.handlers_v1 import (
    BalanceChangeResponse,
    LeaderboardResponse,
    MyWalletResponse,
    TransactionResponse,
    TransactionsPageResponse,
    WalletResponse,
)
from wallet.main import create_sub_app
from wallet.routers import api_v1, internal_v1
from wallet.routers.api_v1 import router
from wallet.routers.internal_v1 import router as internal_router

api = create_sub_app(title="API", routers=[router])
internal = create_sub_app(title="Internal API", routers=[internal_router])

database = MagicMock()
broker = MagicMock()
for sub_app in (api, internal):
    sub_app.dependency_overrides[get_database] = lambda: database
    sub_app.dependency_overrides[get_broker] = lambda: broker

USER_ID = uuid.UUID(int=1)
ADMIN_ID = uuid.UUID(int=99)
PLAYER = {"X-User-Id": str(USER_ID), "X-User-Role": "player"}
ADMIN = {"X-User-Id": str(ADMIN_ID), "X-User-Role": "admin"}
NOW = datetime(2026, 11, 20, 18, 0, tzinfo=UTC)

TRANSACTION = TransactionResponse(
    id=uuid.UUID(int=5),
    created_at=NOW,
    amount=-10,
    balance_after=90,
    type=TransactionType.PURCHASE,
    reference_id=uuid.UUID(int=7),
)
BALANCE_CHANGE = BalanceChangeResponse(balance=90, transaction=TRANSACTION)


async def _client(app: Any) -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        yield client


@pytest.fixture
async def client() -> AsyncIterator[httpx.AsyncClient]:
    async for client in _client(api):
        yield client


@pytest.fixture
async def internal_client() -> AsyncIterator[httpx.AsyncClient]:
    async for client in _client(internal):
        yield client


def mock_handler(
    monkeypatch: pytest.MonkeyPatch, module: Any, name: str, **kwargs: Any
) -> AsyncMock:
    mock = AsyncMock(**kwargs)
    monkeypatch.setattr(module, name, mock)
    return mock


# GET /v1/wallets/me


async def test_get_my_wallet(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    wallet = MyWalletResponse(user_id=USER_ID, balance=100, total_won=0, updated_at=NOW)
    handler = mock_handler(
        monkeypatch, api_v1, "get_my_wallet_handler", return_value=wallet
    )

    response = await client.get("/v1/wallets/me", headers=PLAYER)

    assert response.status_code == 200
    assert response.json() == {
        "user_id": str(USER_ID),
        "balance": 100,
        "total_won": 0,
        "updated_at": "2026-11-20T18:00:00Z",
    }
    handler.assert_awaited_once_with(database, USER_ID)


async def test_get_my_wallet_not_found(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    mock_handler(
        monkeypatch, api_v1, "get_my_wallet_handler", side_effect=WalletNotFound
    )

    response = await client.get("/v1/wallets/me", headers=PLAYER)

    assert response.status_code == 404


@pytest.mark.parametrize("headers", [{}, {"X-User-Id": "not-a-uuid"}])
async def test_get_my_wallet_without_identity(
    client: httpx.AsyncClient, headers: dict[str, str]
) -> None:
    response = await client.get("/v1/wallets/me", headers=headers)

    assert response.status_code == 401


# GET /v1/wallets/me/transactions


async def test_list_my_transactions(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    page = TransactionsPageResponse(items=[TRANSACTION], total=1)
    handler = mock_handler(
        monkeypatch, api_v1, "list_transactions_handler", return_value=page
    )

    response = await client.get(
        "/v1/wallets/me/transactions",
        params={
            "type": "purchase",
            "from": "2026-11-01T00:00:00Z",
            "to": "2026-11-30T00:00:00Z",
            "limit": 1000,
            "offset": 3,
        },
        headers=PLAYER,
    )

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["items"][0]["reference_id"] == str(uuid.UUID(int=7))
    handler.assert_awaited_once_with(
        database,
        user_id=USER_ID,
        transaction_type=TransactionType.PURCHASE,
        created_from=datetime(2026, 11, 1, tzinfo=UTC),
        created_to=datetime(2026, 11, 30, tzinfo=UTC),
        limit=1000,
        offset=3,
    )


async def test_list_my_transactions_from_after_to(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    mock_handler(
        monkeypatch, api_v1, "list_transactions_handler", side_effect=InvalidDateRange
    )

    response = await client.get("/v1/wallets/me/transactions", headers=PLAYER)

    assert response.status_code == 422


@pytest.mark.parametrize(
    "params",
    [{"limit": 0}, {"limit": 1001}, {"offset": -1}, {"type": "bogus"}],
)
async def test_list_my_transactions_invalid_query(
    client: httpx.AsyncClient, params: dict[str, Any]
) -> None:
    response = await client.get(
        "/v1/wallets/me/transactions", params=params, headers=PLAYER
    )

    assert response.status_code == 422


async def test_list_my_transactions_without_identity(
    client: httpx.AsyncClient,
) -> None:
    response = await client.get("/v1/wallets/me/transactions")

    assert response.status_code == 401


# GET /v1/wallets


async def test_get_wallets(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    other = uuid.UUID(int=2)
    wallet = WalletResponse(user_id=USER_ID, balance=100, total_won=0)
    handler = mock_handler(
        monkeypatch, api_v1, "get_wallets_handler", return_value=[wallet]
    )

    response = await client.get(
        "/v1/wallets", params={"user_ids": f"{USER_ID}, {other},"}, headers=ADMIN
    )

    assert response.status_code == 200
    assert response.json() == [
        {"user_id": str(USER_ID), "balance": 100, "total_won": 0}
    ]
    handler.assert_awaited_once_with(database, [USER_ID, other])


async def test_get_wallets_accepts_x_user_roles(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    mock_handler(monkeypatch, api_v1, "get_wallets_handler", return_value=[])
    headers = {"X-User-Id": str(ADMIN_ID), "X-User-Roles": "player, admin"}

    response = await client.get(
        "/v1/wallets", params={"user_ids": str(USER_ID)}, headers=headers
    )

    assert response.status_code == 200


async def test_get_wallets_too_many_ids(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    mock_handler(monkeypatch, api_v1, "get_wallets_handler", side_effect=TooManyUserIds)

    response = await client.get(
        "/v1/wallets", params={"user_ids": str(USER_ID)}, headers=ADMIN
    )

    assert response.status_code == 422


async def test_get_wallets_invalid_id(client: httpx.AsyncClient) -> None:
    response = await client.get(
        "/v1/wallets", params={"user_ids": f"{USER_ID},nope"}, headers=ADMIN
    )

    assert response.status_code == 422


async def test_get_wallets_missing_ids(client: httpx.AsyncClient) -> None:
    response = await client.get("/v1/wallets", headers=ADMIN)

    assert response.status_code == 422


async def test_get_wallets_not_admin(client: httpx.AsyncClient) -> None:
    response = await client.get(
        "/v1/wallets", params={"user_ids": str(USER_ID)}, headers=PLAYER
    )

    assert response.status_code == 403


async def test_get_wallets_without_identity(client: httpx.AsyncClient) -> None:
    response = await client.get("/v1/wallets", params={"user_ids": str(USER_ID)})

    assert response.status_code == 401


# GET /v1/wallets/{user_id}


async def test_get_wallet_is_public(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    wallet = WalletResponse(user_id=USER_ID, balance=100, total_won=5)
    handler = mock_handler(
        monkeypatch, api_v1, "get_wallet_handler", return_value=wallet
    )

    response = await client.get(f"/v1/wallets/{USER_ID}")

    assert response.status_code == 200
    assert response.json() == {"user_id": str(USER_ID), "balance": 100, "total_won": 5}
    handler.assert_awaited_once_with(database, USER_ID)


async def test_get_wallet_not_found(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    mock_handler(monkeypatch, api_v1, "get_wallet_handler", side_effect=WalletNotFound)

    response = await client.get(f"/v1/wallets/{USER_ID}")

    assert response.status_code == 404


async def test_get_wallet_invalid_id(client: httpx.AsyncClient) -> None:
    response = await client.get("/v1/wallets/nope")

    assert response.status_code == 422


# POST /v1/wallets/{user_id}:adjust


async def test_adjust_wallet(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    handler = mock_handler(
        monkeypatch, api_v1, "adjust_wallet_handler", return_value=BALANCE_CHANGE
    )

    response = await client.post(
        f"/v1/wallets/{USER_ID}:adjust",
        json={"amount": -10, "description": "Correction."},
        headers=ADMIN,
    )

    assert response.status_code == 200
    assert response.json()["balance"] == 90
    assert response.json()["transaction"]["id"] == str(TRANSACTION.id)
    handler.assert_awaited_once_with(
        database,
        broker,
        admin_id=ADMIN_ID,
        user_id=USER_ID,
        amount=-10,
        description="Correction.",
    )


@pytest.mark.parametrize(
    "body",
    [
        {"amount": 0, "description": "x"},
        {"amount": 5, "description": ""},
        {"amount": 5},
        {"description": "x"},
    ],
)
async def test_adjust_wallet_invalid_body(
    client: httpx.AsyncClient, body: dict[str, Any]
) -> None:
    response = await client.post(
        f"/v1/wallets/{USER_ID}:adjust", json=body, headers=ADMIN
    )

    assert response.status_code == 422


@pytest.mark.parametrize(
    ("error", "status"), [(WalletNotFound, 404), (InsufficientBalance, 422)]
)
async def test_adjust_wallet_errors(
    client: httpx.AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    error: type[Exception],
    status: int,
) -> None:
    mock_handler(monkeypatch, api_v1, "adjust_wallet_handler", side_effect=error)

    response = await client.post(
        f"/v1/wallets/{USER_ID}:adjust",
        json={"amount": -10, "description": "x"},
        headers=ADMIN,
    )

    assert response.status_code == status


async def test_adjust_wallet_not_admin(client: httpx.AsyncClient) -> None:
    response = await client.post(
        f"/v1/wallets/{USER_ID}:adjust",
        json={"amount": 10, "description": "x"},
        headers=PLAYER,
    )

    assert response.status_code == 403


# GET /v1/leaderboard


async def test_leaderboard_for_guest(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    page = LeaderboardResponse(items=[], total=0, my_rank=None)
    handler = mock_handler(
        monkeypatch, api_v1, "get_leaderboard_handler", return_value=page
    )

    response = await client.get("/v1/leaderboard")

    assert response.status_code == 200
    assert response.json() == {"items": [], "total": 0, "my_rank": None}
    handler.assert_awaited_once_with(
        database,
        caller_id=None,
        sort=LeaderboardSort.TOTAL_WON,
        limit=50,
        offset=0,
    )


async def test_leaderboard_for_logged_in_caller(
    client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    page = LeaderboardResponse(items=[], total=3, my_rank=2)
    handler = mock_handler(
        monkeypatch, api_v1, "get_leaderboard_handler", return_value=page
    )

    response = await client.get(
        "/v1/leaderboard",
        params={"sort": "balance", "limit": 10, "offset": 10},
        headers=PLAYER,
    )

    assert response.json()["my_rank"] == 2
    handler.assert_awaited_once_with(
        database, caller_id=USER_ID, sort=LeaderboardSort.BALANCE, limit=10, offset=10
    )


async def test_leaderboard_invalid_sort(client: httpx.AsyncClient) -> None:
    response = await client.get("/v1/leaderboard", params={"sort": "username"})

    assert response.status_code == 422


# POST /internal/v1/wallets/{user_id}:charge


async def test_charge_wallet(
    internal_client: httpx.AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    reference_id = uuid.UUID(int=7)
    handler = mock_handler(
        monkeypatch, internal_v1, "charge_wallet_handler", return_value=BALANCE_CHANGE
    )

    response = await internal_client.post(
        f"/v1/wallets/{USER_ID}:charge",
        json={"amount": 10, "reference_id": str(reference_id)},
    )

    assert response.status_code == 200
    assert response.json()["balance"] == 90
    handler.assert_awaited_once_with(
        database, user_id=USER_ID, amount=10, reference_id=reference_id
    )


@pytest.mark.parametrize(
    ("error", "status"), [(WalletNotFound, 404), (InsufficientBalance, 409)]
)
async def test_charge_wallet_errors(
    internal_client: httpx.AsyncClient,
    monkeypatch: pytest.MonkeyPatch,
    error: type[Exception],
    status: int,
) -> None:
    mock_handler(monkeypatch, internal_v1, "charge_wallet_handler", side_effect=error)

    response = await internal_client.post(
        f"/v1/wallets/{USER_ID}:charge",
        json={"amount": 10, "reference_id": str(uuid.UUID(int=7))},
    )

    assert response.status_code == status


@pytest.mark.parametrize(
    "body",
    [
        {"amount": 0, "reference_id": str(uuid.UUID(int=7))},
        {"amount": -5, "reference_id": str(uuid.UUID(int=7))},
        {"amount": 5},
        {"amount": 5, "reference_id": "nope"},
    ],
)
async def test_charge_wallet_invalid_body(
    internal_client: httpx.AsyncClient, body: dict[str, Any]
) -> None:
    response = await internal_client.post(f"/v1/wallets/{USER_ID}:charge", json=body)

    assert response.status_code == 422


async def test_charge_is_not_on_the_public_api(client: httpx.AsyncClient) -> None:
    response = await client.post(
        f"/v1/wallets/{USER_ID}:charge",
        json={"amount": 10, "reference_id": str(uuid.UUID(int=7))},
    )

    assert response.status_code in (404, 405)
