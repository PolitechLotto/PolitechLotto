"""Rate limits. Each test uses its own client IP (see conftest.py) and its own
users, so the limits never leak into other tests or into a re-run of the suite."""

import uuid

import httpx
import pytest

from helpers import ALLOWED_ORIGIN, GATEWAY_URL, bearer, make_token, random_ip


def _statuses(
    client: httpx.Client, count: int, path: str, headers: dict[str, str] | None = None
) -> list[int]:
    return [client.post(path, headers=headers).status_code for _ in range(count)]


@pytest.mark.parametrize(
    ("path", "limit"), [("/api/auth/v1/token", 5), ("/api/auth/v1/token:refresh", 10)]
)
def test_per_ip_limit(client: httpx.Client, path: str, limit: int) -> None:
    assert _statuses(client, limit, path) == [200] * limit

    response = client.post(path, headers={"Origin": ALLOWED_ORIGIN})

    assert response.status_code == 429
    assert response.json() == {"detail": "Too Many Requests"}
    assert response.headers["access-control-allow-origin"] == ALLOWED_ORIGIN


@pytest.mark.parametrize(
    ("path", "limit"), [("/api/auth/v1/token", 5), ("/api/auth/v1/token:refresh", 10)]
)
def test_per_ip_limit_does_not_affect_other_ips(
    client: httpx.Client, path: str, limit: int
) -> None:
    _statuses(client, limit + 1, path)

    with httpx.Client(
        base_url=GATEWAY_URL, headers={"X-Forwarded-For": random_ip()}
    ) as other:
        assert other.post(path).status_code == 200


def test_token_limits_are_separate(client: httpx.Client) -> None:
    assert _statuses(client, 6, "/api/auth/v1/token")[-1] == 429

    assert client.post("/api/auth/v1/token:refresh").status_code == 200


@pytest.mark.parametrize("path", ["/api/auth/v1/token", "/api/auth/v1/token:refresh"])
def test_only_post_is_counted(client: httpx.Client, path: str) -> None:
    for _ in range(12):
        client.get(path)
        client.options(path, headers={"Origin": ALLOWED_ORIGIN})

    assert client.post(path).status_code == 200


def test_coupon_limit_per_user(client: httpx.Client) -> None:
    alice = bearer(make_token(sub=str(uuid.uuid4())))
    bob = bearer(make_token(sub=str(uuid.uuid4())))

    assert _statuses(client, 30, "/api/betting/v1/coupons", headers=alice) == [200] * 30

    response = client.post("/api/betting/v1/coupons", headers=alice)
    assert response.status_code == 429
    assert response.json() == {"detail": "Too Many Requests"}

    # Same IP, different user: not limited.
    assert client.post("/api/betting/v1/coupons", headers=bob).status_code == 200
    # Reading coupons is not limited.
    assert client.get("/api/betting/v1/coupons", headers=alice).status_code == 200


def test_coupon_limit_follows_user_across_ips() -> None:
    alice = bearer(make_token(sub=str(uuid.uuid4())))

    for _ in range(30):
        with httpx.Client(
            base_url=GATEWAY_URL, headers={"X-Forwarded-For": random_ip()}
        ) as c:
            assert c.post("/api/betting/v1/coupons", headers=alice).status_code == 200

    with httpx.Client(
        base_url=GATEWAY_URL, headers={"X-Forwarded-For": random_ip()}
    ) as c:
        assert c.post("/api/betting/v1/coupons", headers=alice).status_code == 429
