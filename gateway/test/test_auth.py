import base64
import json
import uuid
from datetime import timedelta

import httpx
import pytest

from helpers import assert_not_proxied, bearer, make_token

PROTECTED = ("GET", "/api/lotto/v1/games")

PUBLIC_ROUTES = [
    ("POST", "/api/auth/v1/register"),
    ("POST", "/api/auth/v1/token"),
    ("POST", "/api/auth/v1/token:refresh"),
    ("GET", "/api/wallet/v1/leaderboard"),
    ("GET", f"/api/wallet/v1/wallets/{uuid.uuid4()}"),
]

PROTECTED_ROUTES = [
    PROTECTED,
    ("GET", "/api/wallet/v1/wallets/me"),
    ("GET", "/api/auth/v1/token"),
    ("POST", "/api/wallet/v1/leaderboard"),
    ("POST", "/api/betting/v1/coupons"),
    ("GET", "/api/admin/v1/players"),
    ("POST", "/api/auth/v1/register/extra"),
]

IDENTITY_HEADERS = ("x-user-id", "x-user-role", "x-user-roles")


def _b64(data: dict[str, object]) -> str:
    return base64.urlsafe_b64encode(json.dumps(data).encode()).rstrip(b"=").decode()


def _unsigned_token() -> str:
    header = _b64({"alg": "none", "typ": "JWT"})
    payload = _b64(
        {
            "iss": "politechlotto-auth",
            "sub": str(uuid.uuid4()),
            "role": "admin",
            "exp": 4102444800,
        }
    )
    return f"{header}.{payload}."


def _tampered_token() -> str:
    header, _, signature = make_token(role="player").split(".")
    payload = _b64(
        {
            "iss": "politechlotto-auth",
            "sub": str(uuid.uuid4()),
            "role": "admin",
            "exp": 4102444800,
        }
    )
    return f"{header}.{payload}.{signature}"


INVALID_TOKENS = {
    "wrong-secret": make_token(secret="some-other-secret-that-is-long-enough"),
    "alg-none": _unsigned_token(),
    "alg-hs512": make_token(algorithm="HS512"),
    "tampered-payload": _tampered_token(),
    "wrong-issuer": make_token(iss="someone-else"),
    "no-exp": make_token(exp=None),
    "no-sub": make_token(sub="", role="player"),
    "not-yet-valid": make_token(nbf=4102444800),
    "garbage": "not-a-jwt",
}


def test_valid_token_sets_identity_headers(client: httpx.Client) -> None:
    user_id = str(uuid.uuid4())
    response = client.request(
        *PROTECTED, headers=bearer(make_token(sub=user_id, role="admin"))
    )

    assert response.status_code == 200
    headers = response.json()["headers"]
    assert headers["x-user-id"] == user_id
    assert headers["x-user-role"] == "admin"
    assert headers["x-user-roles"] == "admin"


@pytest.mark.parametrize(("method", "path"), PROTECTED_ROUTES)
def test_protected_route_without_token_returns_401(
    client: httpx.Client, method: str, path: str
) -> None:
    response = client.request(method, path)

    assert response.status_code == 401
    assert response.json() == {"detail": "Not authenticated"}
    assert response.headers["www-authenticate"] == "Bearer"
    assert_not_proxied(response)


@pytest.mark.parametrize("token", INVALID_TOKENS.values(), ids=INVALID_TOKENS.keys())
def test_protected_route_with_invalid_token_returns_401(
    client: httpx.Client, token: str
) -> None:
    response = client.request(*PROTECTED, headers=bearer(token))

    assert response.status_code == 401
    assert response.json() == {"detail": "Invalid token"}
    assert_not_proxied(response)


def test_protected_route_with_expired_token_returns_401(client: httpx.Client) -> None:
    token = make_token(expires_in=timedelta(seconds=-1))

    response = client.request(*PROTECTED, headers=bearer(token))

    assert response.status_code == 401
    assert response.json() == {"detail": "Token expired"}
    assert_not_proxied(response)


@pytest.mark.parametrize(
    "authorization", ["Basic dXNlcjpwYXNz", "Bearer", "Bearer a b", "token"]
)
def test_malformed_authorization_header_returns_401(
    client: httpx.Client, authorization: str
) -> None:
    response = client.request(*PROTECTED, headers={"Authorization": authorization})

    assert response.status_code == 401
    assert_not_proxied(response)


def test_bearer_scheme_is_case_insensitive(client: httpx.Client) -> None:
    response = client.request(
        *PROTECTED, headers={"Authorization": f"bearer {make_token()}"}
    )

    assert response.status_code == 200


@pytest.mark.parametrize(("method", "path"), PUBLIC_ROUTES)
def test_public_route_without_token_is_proxied_without_identity(
    client: httpx.Client, method: str, path: str
) -> None:
    response = client.request(method, path)

    assert response.status_code == 200
    headers = response.json()["headers"]
    assert not set(IDENTITY_HEADERS) & headers.keys()


@pytest.mark.parametrize(("method", "path"), PUBLIC_ROUTES)
def test_public_route_with_valid_token_gets_identity(
    client: httpx.Client, method: str, path: str
) -> None:
    user_id = str(uuid.uuid4())

    response = client.request(method, path, headers=bearer(make_token(sub=user_id)))

    assert response.status_code == 200
    headers = response.json()["headers"]
    assert headers["x-user-id"] == user_id
    assert headers["x-user-role"] == "player"
    assert headers["x-user-roles"] == "player"


@pytest.mark.parametrize(("method", "path"), PUBLIC_ROUTES)
def test_public_route_with_invalid_token_is_treated_as_guest(
    client: httpx.Client, method: str, path: str
) -> None:
    token = make_token(expires_in=timedelta(seconds=-1))

    response = client.request(method, path, headers=bearer(token))

    assert response.status_code == 200
    headers = response.json()["headers"]
    assert not set(IDENTITY_HEADERS) & headers.keys()


@pytest.mark.parametrize(
    "spoofed",
    [
        {"X-User-Id": "spoofed", "X-User-Role": "admin", "X-User-Roles": "admin"},
        {"x-user-id": "spoofed", "x-user-role": "admin", "x-user-roles": "admin"},
    ],
)
def test_strips_client_identity_headers_without_token(
    client: httpx.Client, spoofed: dict[str, str]
) -> None:
    response = client.get("/api/wallet/v1/leaderboard", headers=spoofed)

    assert response.status_code == 200
    headers = response.json()["headers"]
    assert not set(IDENTITY_HEADERS) & headers.keys()


def test_replaces_client_identity_headers_with_token_identity(
    client: httpx.Client,
) -> None:
    user_id = str(uuid.uuid4())
    response = client.request(
        *PROTECTED,
        headers={
            **bearer(make_token(sub=user_id, role="player")),
            "X-User-Id": "spoofed",
            "X-User-Role": "admin",
            "X-User-Roles": "admin",
        },
    )

    assert response.status_code == 200
    headers = response.json()["headers"]
    assert headers["x-user-id"] == user_id
    assert headers["x-user-role"] == "player"
    assert headers["x-user-roles"] == "player"


def test_spoofed_identity_headers_do_not_authenticate(client: httpx.Client) -> None:
    response = client.request(
        *PROTECTED, headers={"X-User-Id": str(uuid.uuid4()), "X-User-Role": "admin"}
    )

    assert response.status_code == 401
    assert_not_proxied(response)
