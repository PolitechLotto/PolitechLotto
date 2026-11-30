"""Dev only: creates the tables of a service that has no Alembic migrations yet.

Run inside the service container, e.g.:
    docker compose exec -T lotto python - lotto < scripts/create_tables.py
"""

import asyncio
import importlib
import os
import sys

from sqlalchemy.ext.asyncio import create_async_engine


async def main(service: str) -> None:
    base = importlib.import_module(f"{service}.connectors.models").Base
    engine = create_async_engine(os.environ["DATABASE_URL"])
    async with engine.begin() as connection:
        await connection.run_sync(base.metadata.create_all)
    await engine.dispose()
    print(f"{service}: tables ready")


asyncio.run(main(sys.argv[1]))
