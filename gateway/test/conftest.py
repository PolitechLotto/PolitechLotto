from collections.abc import Iterator

import httpx
import pytest

from helpers import GATEWAY_URL, random_ip


@pytest.fixture
def client_ip() -> str:
    return random_ip()


@pytest.fixture
def client(client_ip: str) -> Iterator[httpx.Client]:
    # The test gateway config takes the client IP from X-Forwarded-For
    # (gateway/test/realip.conf), so every test is its own client for the
    # per-IP rate limits and tests do not affect each other.
    with httpx.Client(
        base_url=GATEWAY_URL, headers={"X-Forwarded-For": client_ip}, timeout=5.0
    ) as http_client:
        yield http_client
