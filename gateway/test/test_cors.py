import httpx
import pytest

from helpers import ALLOWED_ORIGIN, bearer, make_token

OTHER_ORIGIN = "http://evil.example.com"

PREFLIGHT_HEADERS = {
    "Access-Control-Request-Method": "POST",
    "Access-Control-Request-Headers": "authorization, content-type",
}


def assert_cors_allowed(response: httpx.Response) -> None:
    assert response.headers["access-control-allow-origin"] == ALLOWED_ORIGIN
    assert response.headers["access-control-allow-credentials"] == "true"
    assert "Origin" in response.headers["vary"]


def assert_no_cors(response: httpx.Response) -> None:
    assert "access-control-allow-origin" not in response.headers
    assert "access-control-allow-credentials" not in response.headers


@pytest.mark.parametrize(
    "path",
    [
        "/api/betting/v1/coupons",
        "/api/auth/v1/token",
        "/api/lotto/v1/games",
        "/nowhere",
    ],
)
def test_preflight_from_allowed_origin_is_answered_by_gateway(
    client: httpx.Client, path: str
) -> None:
    response = client.options(
        path, headers={"Origin": ALLOWED_ORIGIN, **PREFLIGHT_HEADERS}
    )

    # The echo upstream would answer 200 with a body.
    assert response.status_code == 204
    assert response.content == b""
    assert_cors_allowed(response)
    methods = response.headers["access-control-allow-methods"]
    assert {"GET", "POST", "PUT", "PATCH", "DELETE"} <= {
        m.strip() for m in methods.split(",")
    }
    allowed_headers = response.headers["access-control-allow-headers"].lower()
    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers


@pytest.mark.parametrize(
    "origin", [OTHER_ORIGIN, ALLOWED_ORIGIN + ".evil.com", ALLOWED_ORIGIN + "/", "null"]
)
def test_preflight_from_other_origin_is_rejected(
    client: httpx.Client, origin: str
) -> None:
    response = client.options(
        "/api/betting/v1/coupons", headers={"Origin": origin, **PREFLIGHT_HEADERS}
    )

    assert response.status_code == 403
    assert_no_cors(response)


def test_request_from_allowed_origin_gets_cors_headers(client: httpx.Client) -> None:
    response = client.get(
        "/api/lotto/v1/games",
        headers={"Origin": ALLOWED_ORIGIN, **bearer(make_token())},
    )

    assert response.status_code == 200
    assert response.json()["service"] == "lotto"
    # The upstream's own "Access-Control-Allow-Origin: *" is replaced.
    assert response.headers.get_list("access-control-allow-origin") == [ALLOWED_ORIGIN]
    assert_cors_allowed(response)


def test_request_from_other_origin_gets_no_cors_headers(client: httpx.Client) -> None:
    response = client.get(
        "/api/lotto/v1/games", headers={"Origin": OTHER_ORIGIN, **bearer(make_token())}
    )

    assert_no_cors(response)


@pytest.mark.parametrize(
    ("path", "status"), [("/api/lotto/v1/games", 401), ("/internal/v1/wallets", 404)]
)
def test_gateway_errors_get_cors_headers(
    client: httpx.Client, path: str, status: int
) -> None:
    response = client.get(path, headers={"Origin": ALLOWED_ORIGIN})

    assert response.status_code == status
    assert_cors_allowed(response)
