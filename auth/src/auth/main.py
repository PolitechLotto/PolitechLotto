import asyncio
import os
from collections.abc import AsyncIterator, Iterable
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from alembic import command
from alembic.config import Config
from fastapi import APIRouter, FastAPI, Response, status

from .connectors import get_connectors_object
from .routers.api_v1 import router

ALEMBIC_CONFIG = Path(__file__).resolve().parent.parent / "alembic.ini"


def run_migrations() -> None:
    """Brings the database schema up to date. Set `RUN_MIGRATIONS=0` to skip."""
    command.upgrade(Config(str(ALEMBIC_CONFIG)), "head")


def create_sub_app(
    title: str,
    routers: Iterable[APIRouter],
    extra_fastapi_args: dict[str, Any] | None = None,
) -> FastAPI:
    app = FastAPI(title=title, **(extra_fastapi_args or {}))
    for api_router in routers:
        app.include_router(api_router)
    return app


def create_app(
    lifespan: Any,
    title: str,
    router_prefix: str | None = None,
    *,
    include_health_checks: bool = True,
    extra_fastapi_args: dict[str, Any] | None = None,
) -> FastAPI:
    app = FastAPI(title=title, lifespan=lifespan, **(extra_fastapi_args or {}))

    if include_health_checks:

        @app.get("/health/alive", description="Health check endpoint.")
        async def health_alive() -> Response:
            return Response(status_code=status.HTTP_200_OK)

    return app


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator:
    if os.environ.get("RUN_MIGRATIONS", "1") != "0":
        # Alembic runs its own event loop, so it gets a thread.
        await asyncio.to_thread(run_migrations)
    connectors = get_connectors_object()
    yield
    await connectors.db.close()
    await connectors.broker.close()


app = create_app(lifespan=lifespan, title="auth")
app.mount("/api/", create_sub_app(title="API", routers=[router]))
