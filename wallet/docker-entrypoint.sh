#!/bin/sh
set -e

alembic -c /app/alembic.ini upgrade head
exec python -m uvicorn --host 0.0.0.0 --port 8000 --forwarded-allow-ips "*" wallet.main:app "$@"
