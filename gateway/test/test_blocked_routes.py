import httpx
import pytest

from helpers import assert_not_proxied, bearer, make_token

BLOCKED_PATHS = [
    "/internal/v1/wallets",
    "/internal",
    "/health/alive",
    "/health",
    "/api/wallet/internal/v1/wallets",
    "/api/wallet/internal",
    "/api/lotto/health/alive",
    "/api/lotto/health",
]

# Sent byte-for-byte (no client-side normalisation).
TRAVERSAL_TARGETS = [
    b"/api/lotto/../internal/v1/games",
    b"/api/lotto/v1/../../../internal/v1/games",
    b"/api/lotto/%2e%2e/internal/v1/games",
    b"/api/lotto/v1/%2E%2E/%2E%2E/%2E%2E/health/alive",
    b"/api/wallet/%69nternal/v1/wallets",
    b"//internal/v1/wallets",
]


@pytest.mark.parametrize("path", BLOCKED_PATHS)
@pytest.mark.parametrize("method", ["GET", "POST"])
def test_internal_and_health_routes_return_404(
    client: httpx.Client, path: str, method: str
) -> None:
    response = client.request(method, path, headers=bearer(make_token(role="admin")))

    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}
    assert_not_proxied(response)


@pytest.mark.parametrize("target", TRAVERSAL_TARGETS)
def test_path_tricks_do_not_reach_internal_routes(
    client: httpx.Client, target: bytes
) -> None:
    response = client.get(
        "/", headers=bearer(make_token(role="admin")), extensions={"target": target}
    )

    assert response.status_code in (400, 404)
    assert_not_proxied(response)
