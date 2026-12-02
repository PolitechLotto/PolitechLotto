"""Shared helpers for the gateway integration tests."""

import os
import random
import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
import jwt

GATEWAY_URL = os.environ.get("GATEWAY_URL", "http://localhost:8080")
JWT_SECRET = os.environ.get(
    "JWT_SECRET", "politechlotto-dev-secret-change-me-in-production"
)
JWT_ISSUER = "politechlotto-auth"
ALLOWED_ORIGIN = os.environ.get("CORS_ALLOWED_ORIGIN", "http://localhost:3000")

SERVICES = ["auth", "lotto", "betting", "wallet", "admin", "notifications"]


def make_token(
    sub: str | None = None,
    role: str = "player",
    *,
    expires_in: timedelta = timedelta(minutes=15),
    secret: str = JWT_SECRET,
    algorithm: str = "HS256",
    **overrides: Any,
) -> str:
    now = datetime.now(UTC)
    claims: dict[str, Any] = {
        "iss": JWT_ISSUER,
        "sub": str(uuid.uuid4()) if sub is None else sub,
        "username": "tester",
        "role": role,
        "iat": now,
        "exp": now + expires_in,
        "jti": str(uuid.uuid4()),
    }
    claims.update(overrides)
    claims = {key: value for key, value in claims.items() if value is not None}
    return jwt.encode(claims, secret, algorithm=algorithm)


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def random_ip() -> str:
    return "10.{}.{}.{}".format(*(random.randint(1, 254) for _ in range(3)))


def assert_not_proxied(response: httpx.Response) -> None:
    # The echo upstream always answers with a "service" key.
    assert "service" not in response.text
