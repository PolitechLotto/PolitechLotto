import uuid
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import jwt
import pytest

from auth.connectors import get_broker, get_database
from auth.connectors.models import UserRole, UserStatus
from auth.handlers.security import hash_refresh_token
from auth.main import create_sub_app
from auth.routers.api_v1 import router
from auth.settings import get_settings

from .conftest import (
    ADMIN_ID,
    PASSWORD,
    TEST_SETTINGS,
    USER_ID,
    FakeBroker,
    FakeDatabase,
    make_user,
)

REGISTERED_USER_KEYS = {"id", "email", "username", "role", "created_at"}
CURRENT_USER_KEYS = REGISTERED_USER_KEYS | {"last_login_at"}
ADMIN_USER_KEYS = {
    "id",
    "username",
    "email",
    "role",
    "created_at",
    "last_login_at",
    "last_seen_at",
    "is_online",
}
PUBLIC_USER_KEYS = {"id", "username", "last_login_at", "is_online"}
ADMIN_HEADERS = {"X-User-Id": str(ADMIN_ID), "X-User-Roles": "admin"}
PLAYER_HEADERS = {"X-User-Id": str(USER_ID), "X-User-Roles": "player"}


@pytest.fixture
async def client(
    fake_db: FakeDatabase, fake_broker: FakeBroker
) -> AsyncIterator[httpx.AsyncClient]:
    app = create_sub_app(title="API", routers=[router])
    app.dependency_overrides[get_database] = lambda: fake_db
    app.dependency_overrides[get_broker] = lambda: fake_broker
    app.dependency_overrides[get_settings] = lambda: TEST_SETTINGS
    async with httpx.AsyncClient(
        transport=httpx.ASGITransport(app=app), base_url="http://testserver"
    ) as client:
        yield client


# POST /v1/users


async def test_register_creates_player(
    client: httpx.AsyncClient, fake_db: FakeDatabase, fake_broker: FakeBroker
) -> None:
    response = await client.post(
        "/v1/users",
        json={"email": " Nowy@Example.com ", "username": "nowy", "password": PASSWORD},
    )

    assert response.status_code == 201
    body = response.json()
    assert set(body) == REGISTERED_USER_KEYS
    assert body["email"] == "nowy@example.com"
    assert body["username"] == "nowy"
    assert body["role"] == "player"
    assert "password" not in response.text
    assert fake_broker.published == [
        (
            "user.registered",
            {"user_id": body["id"], "email": "nowy@example.com", "username": "nowy"},
        )
    ]
    assert uuid.UUID(body["id"]) in fake_db.users


@pytest.mark.parametrize(
    ("email", "username", "expected"),
    [
        ("gracz@example.com", "inny", "Email is already registered."),
        ("inny@example.com", "GRACZ", "Username is already taken."),
    ],
)
async def test_register_rejects_taken_email_or_username(
    client: httpx.AsyncClient,
    fake_db: FakeDatabase,
    email: str,
    username: str,
    expected: str,
) -> None:
    fake_db.users[USER_ID] = make_user()

    response = await client.post(
        "/v1/users",
        json={"email": email, "username": username, "password": PASSWORD},
    )

    assert response.status_code == 409
    assert response.json() == {"detail": expected}


async def test_register_allows_email_and_username_of_deleted_user(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user(deleted_at=datetime.now(UTC))

    response = await client.post(
        "/v1/users",
        json={"email": "gracz@example.com", "username": "gracz", "password": PASSWORD},
    )

    assert response.status_code == 201


@pytest.mark.parametrize(
    "body",
    [
        {"email": "not-an-email", "username": "nowy", "password": PASSWORD},
        {"email": "a@b.pl", "username": "ab", "password": PASSWORD},
        {"email": "a@b.pl", "username": "spacja w nazwie", "password": PASSWORD},
        {"email": "a@b.pl", "username": "x" * 33, "password": PASSWORD},
        {"email": "a@b.pl", "username": "nowy", "password": "short"},
        {"email": "a@b.pl", "username": "nowy"},
    ],
)
async def test_register_validates_body(
    client: httpx.AsyncClient, fake_db: FakeDatabase, body: dict[str, str]
) -> None:
    response = await client.post("/v1/users", json=body)

    assert response.status_code == 422
    assert fake_db.users == {}


# POST /v1/token


@pytest.mark.parametrize("login", ["gracz", "GRACZ", "gracz@example.com"])
async def test_login_returns_token_pair(
    client: httpx.AsyncClient, fake_db: FakeDatabase, login: str
) -> None:
    fake_db.users[USER_ID] = make_user()

    response = await client.post(
        "/v1/token", data={"username": login, "password": PASSWORD}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert body["expires_in"] == 15 * 60
    assert body["refresh_expires_in"] == 7 * 24 * 60 * 60
    claims = jwt.decode(
        body["access_token"], TEST_SETTINGS.jwt_secret, algorithms=["HS256"]
    )
    assert claims["sub"] == str(USER_ID)
    assert claims["role"] == "player"
    assert "exp" in claims
    assert hash_refresh_token(body["refresh_token"]) in fake_db.tokens
    assert fake_db.users[USER_ID].last_login_at is not None


@pytest.mark.parametrize(
    ("form", "deleted"),
    [
        ({"username": "gracz", "password": "wrong-password"}, False),
        ({"username": "nobody", "password": PASSWORD}, False),
        ({"username": "gracz", "password": PASSWORD}, True),
    ],
)
async def test_login_rejects_invalid_credentials_with_one_message(
    client: httpx.AsyncClient,
    fake_db: FakeDatabase,
    form: dict[str, str],
    deleted: bool,
) -> None:
    fake_db.users[USER_ID] = make_user(
        deleted_at=datetime.now(UTC) if deleted else None
    )

    response = await client.post("/v1/token", data=form)

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid login or password."}
    assert fake_db.tokens == {}


async def test_login_requires_form_data(client: httpx.AsyncClient) -> None:
    response = await client.post(
        "/v1/token", json={"username": "gracz", "password": PASSWORD}
    )

    assert response.status_code == 422


# POST /v1/token:refresh


async def test_refresh_rotates_refresh_token(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user()
    fake_db.add_token(hash_refresh_token("old-token"))

    response = await client.post(
        "/v1/token:refresh", json={"refresh_token": "old-token"}
    )

    assert response.status_code == 200
    new_token = response.json()["refresh_token"]
    assert new_token != "old-token"
    assert fake_db.tokens[hash_refresh_token("old-token")].revoked_at is not None
    assert fake_db.tokens[hash_refresh_token(new_token)].revoked_at is None

    reused = await client.post("/v1/token:refresh", json={"refresh_token": "old-token"})
    assert reused.status_code == 401


async def test_refresh_rejects_expired_token(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user()
    fake_db.add_token(
        hash_refresh_token("expired"),
        expires_at=datetime.now(UTC) - timedelta(seconds=1),
    )

    response = await client.post("/v1/token:refresh", json={"refresh_token": "expired"})

    assert response.status_code == 401
    assert response.json() == {"detail": "Refresh token is invalid or expired."}


# POST /v1/token:revoke


async def test_revoke_revokes_own_refresh_token(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.add_token(hash_refresh_token("token"))

    response = await client.post(
        "/v1/token:revoke", json={"refresh_token": "token"}, headers=PLAYER_HEADERS
    )

    assert response.status_code == 204
    assert response.content == b""
    assert fake_db.tokens[hash_refresh_token("token")].revoked_at is not None


async def test_revoke_returns_404_for_unknown_token(client: httpx.AsyncClient) -> None:
    response = await client.post(
        "/v1/token:revoke", json={"refresh_token": "nope"}, headers=PLAYER_HEADERS
    )

    assert response.status_code == 404


async def test_revoke_returns_404_for_token_of_another_user(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.add_token(hash_refresh_token("token"), user_id=ADMIN_ID)

    response = await client.post(
        "/v1/token:revoke", json={"refresh_token": "token"}, headers=PLAYER_HEADERS
    )

    assert response.status_code == 404
    assert fake_db.tokens[hash_refresh_token("token")].revoked_at is None


async def test_revoke_requires_identity(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.add_token(hash_refresh_token("token"))

    response = await client.post("/v1/token:revoke", json={"refresh_token": "token"})

    assert response.status_code == 401
    assert fake_db.tokens[hash_refresh_token("token")].revoked_at is None


# GET /v1/users/me


async def test_me_returns_current_user_and_marks_them_online(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user()

    response = await client.get("/v1/users/me", headers=PLAYER_HEADERS)

    assert response.status_code == 200
    body = response.json()
    assert set(body) == CURRENT_USER_KEYS
    assert body["id"] == str(USER_ID)
    assert ("touch_last_seen", USER_ID) in fake_db.calls


@pytest.mark.parametrize("headers", [{}, {"X-User-Id": "not-a-uuid"}])
async def test_me_requires_identity(
    client: httpx.AsyncClient, headers: dict[str, str]
) -> None:
    response = await client.get("/v1/users/me", headers=headers)

    assert response.status_code == 401
    assert response.json() == {"detail": "Not authenticated."}


async def test_me_returns_404_for_deleted_user(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user(deleted_at=datetime.now(UTC))

    response = await client.get("/v1/users/me", headers=PLAYER_HEADERS)

    assert response.status_code == 404


# Admin endpoints


@pytest.mark.parametrize(
    ("method", "url"),
    [("GET", "/v1/users"), ("DELETE", f"/v1/users/{USER_ID}")],
)
async def test_admin_endpoints_require_admin(
    client: httpx.AsyncClient, method: str, url: str
) -> None:
    anonymous = await client.request(method, url)
    player = await client.request(method, url, headers=PLAYER_HEADERS)

    assert anonymous.status_code == 401
    assert player.status_code == 403
    assert player.json() == {"detail": "Admin role required."}


async def test_admin_role_is_also_read_from_x_user_role(
    client: httpx.AsyncClient,
) -> None:
    response = await client.get(
        "/v1/users", headers={"X-User-Id": str(ADMIN_ID), "X-User-Role": "admin"}
    )

    assert response.status_code == 200


# GET /v1/users


async def test_list_users_returns_page(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user(last_seen_at=datetime.now(UTC))

    response = await client.get("/v1/users", headers=ADMIN_HEADERS)

    assert response.status_code == 200
    body = response.json()
    assert body["total"] == 1
    assert body["limit"] == 50
    assert body["offset"] == 0
    assert set(body["items"][0]) == ADMIN_USER_KEYS
    assert body["items"][0]["is_online"] is True


async def test_list_users_parses_query(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    response = await client.get(
        "/v1/users",
        params={"status": "offline", "limit": 200, "offset": 5},
        headers=ADMIN_HEADERS,
    )

    assert response.status_code == 200
    [(name, (status, _, limit, offset))] = fake_db.calls
    assert name == "list_users"
    assert (status, limit, offset) == (UserStatus.OFFLINE, 200, 5)


@pytest.mark.parametrize(
    "params", [{"status": "away"}, {"limit": 0}, {"limit": 201}, {"offset": -1}]
)
async def test_list_users_rejects_invalid_query(
    client: httpx.AsyncClient, fake_db: FakeDatabase, params: dict[str, str | int]
) -> None:
    response = await client.get("/v1/users", params=params, headers=ADMIN_HEADERS)

    assert response.status_code == 422
    assert fake_db.calls == []


# GET /v1/users:batchGet


async def test_batch_get_is_public_and_returns_usernames(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user()
    deleted_id = uuid.uuid4()
    fake_db.users[deleted_id] = make_user(
        id=deleted_id, username="usuniety", deleted_at=datetime.now(UTC)
    )
    unknown = uuid.uuid4()

    response = await client.get(
        "/v1/users:batchGet",
        params={"ids": f"{USER_ID}, {unknown},{deleted_id},{USER_ID}"},
    )

    assert response.status_code == 200
    assert response.json() == [{"id": str(USER_ID), "username": "gracz"}]
    assert fake_db.calls == [("get_users", [USER_ID, unknown, deleted_id])]


async def test_batch_get_accepts_200_ids(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    ids = ",".join(str(uuid.uuid4()) for _ in range(200))

    response = await client.get("/v1/users:batchGet", params={"ids": ids})

    assert response.status_code == 200
    assert response.json() == []


@pytest.mark.parametrize(
    "params",
    [
        {},
        {"ids": "not-a-uuid"},
        {"ids": f"{USER_ID},not-a-uuid"},
        {"ids": ",".join(str(uuid.uuid4()) for _ in range(201))},
    ],
)
async def test_batch_get_validates_ids(
    client: httpx.AsyncClient, fake_db: FakeDatabase, params: dict[str, Any]
) -> None:
    response = await client.get("/v1/users:batchGet", params=params)

    assert response.status_code == 422
    assert fake_db.calls == []


# GET /v1/users/{user_id}


async def test_get_user_returns_public_profile(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user(
        role=UserRole.ADMIN, last_seen_at=datetime.now(UTC)
    )

    response = await client.get(f"/v1/users/{USER_ID}")

    assert response.status_code == 200
    body = response.json()
    assert set(body) == PUBLIC_USER_KEYS
    assert body["username"] == "gracz"
    assert body["is_online"] is True


async def test_get_user_returns_404_for_unknown_or_deleted_user(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user(deleted_at=datetime.now(UTC))

    deleted = await client.get(f"/v1/users/{USER_ID}")
    unknown = await client.get(f"/v1/users/{uuid.uuid4()}")

    assert deleted.status_code == 404
    assert unknown.status_code == 404
    assert unknown.json() == {"detail": "User not found."}


async def test_get_user_rejects_invalid_id(client: httpx.AsyncClient) -> None:
    response = await client.get("/v1/users/abc")

    assert response.status_code == 422


# DELETE /v1/users/{user_id}


async def test_delete_user_soft_deletes_and_logs_out(
    client: httpx.AsyncClient, fake_db: FakeDatabase, fake_broker: FakeBroker
) -> None:
    fake_db.users[USER_ID] = make_user()
    fake_db.add_token(hash_refresh_token("token"))

    response = await client.delete(f"/v1/users/{USER_ID}", headers=ADMIN_HEADERS)

    assert response.status_code == 204
    user = fake_db.users[USER_ID]
    assert user.deleted_at is not None
    assert user.email == "gracz@example.com"
    assert fake_db.tokens[hash_refresh_token("token")].revoked_at is not None
    assert fake_broker.published == [
        ("user.deleted", {"user_id": str(USER_ID), "admin_id": str(ADMIN_ID)})
    ]

    login = await client.post(
        "/v1/token", data={"username": "gracz", "password": PASSWORD}
    )
    assert login.status_code == 401


async def test_delete_user_returns_404_for_unknown_or_deleted_user(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[USER_ID] = make_user(deleted_at=datetime.now(UTC))

    deleted = await client.delete(f"/v1/users/{USER_ID}", headers=ADMIN_HEADERS)
    unknown = await client.delete(f"/v1/users/{uuid.uuid4()}", headers=ADMIN_HEADERS)

    assert deleted.status_code == 404
    assert unknown.status_code == 404


async def test_admin_cannot_delete_themselves(
    client: httpx.AsyncClient, fake_db: FakeDatabase
) -> None:
    fake_db.users[ADMIN_ID] = make_user(id=ADMIN_ID, role=UserRole.ADMIN)

    response = await client.delete(f"/v1/users/{ADMIN_ID}", headers=ADMIN_HEADERS)

    assert response.status_code == 409
    assert fake_db.users[ADMIN_ID].deleted_at is None
