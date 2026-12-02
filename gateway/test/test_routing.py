import httpx
import pytest

from helpers import SERVICES, assert_not_proxied, bearer, make_token


@pytest.mark.parametrize("service", SERVICES)
def test_routes_to_service_without_service_segment(
    client: httpx.Client, service: str
) -> None:
    response = client.get(
        f"/api/{service}/v1/things?page=2&q=a%20b", headers=bearer(make_token())
    )

    assert response.status_code == 200
    echo = response.json()
    assert echo["service"] == service
    assert echo["method"] == "GET"
    assert echo["path"] == "/api/v1/things?page=2&q=a%20b"


@pytest.mark.parametrize("service", SERVICES)
def test_forwards_method_and_body(client: httpx.Client, service: str) -> None:
    response = client.post(
        f"/api/{service}/v1/things", headers=bearer(make_token()), json={"amount": 10}
    )

    assert response.status_code == 200
    echo = response.json()
    assert echo["service"] == service
    assert echo["method"] == "POST"
    assert echo["path"] == "/api/v1/things"
    assert echo["body"] == '{"amount":10}'


def test_keeps_path_encoding_and_colons(client: httpx.Client) -> None:
    response = client.get("/api/lotto/v1/a%20b/c:d", headers=bearer(make_token()))

    assert response.status_code == 200
    assert response.json()["path"] == "/api/v1/a%20b/c:d"


def test_merges_duplicate_slashes(client: httpx.Client) -> None:
    response = client.get("/api//lotto//v1/games", headers=bearer(make_token()))

    assert response.status_code == 200
    echo = response.json()
    assert echo["service"] == "lotto"
    assert echo["path"] == "/api/v1/games"


def test_sets_forwarded_headers(client: httpx.Client, client_ip: str) -> None:
    response = client.get(
        "/api/lotto/v1/games",
        headers={
            **bearer(make_token()),
            "X-Forwarded-Proto": "https",
            "X-Forwarded-Host": "evil",
        },
    )

    headers = response.json()["headers"]
    assert headers["x-forwarded-for"] == client_ip
    assert headers["x-real-ip"] == client_ip
    assert headers["x-forwarded-proto"] == "http"
    assert headers["x-forwarded-host"] == client.base_url.netloc.decode()


@pytest.mark.parametrize(
    "path",
    [
        "/",
        "/api",
        "/api/",
        "/api/unknown/v1/things",
        "/v1/games",
        "/docs",
    ],
)
def test_unknown_paths_return_404(client: httpx.Client, path: str) -> None:
    response = client.get(path, headers=bearer(make_token()))

    assert response.status_code == 404
    assert response.json() == {"detail": "Not Found"}
    assert_not_proxied(response)
