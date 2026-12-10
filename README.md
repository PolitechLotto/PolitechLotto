# PolitechLotto

A lottery platform built as FastAPI microservices (`auth`, `lotto`, `betting`, `wallet`, `admin`)
behind an OpenResty gateway, with a React frontend. Architecture decisions are in
[`docs/ADR`](docs/ADR).

## Local development

The whole backend runs in Docker Compose: the services, PostgreSQL (one database per service),
RabbitMQ and the gateway. Only the gateway is published on the host, at
<http://localhost:8080>. Requests go to `/api/<service>/...`, for example
`/api/wallet/v1/leaderboard`.

The frontend runs on the host with Vite.

### Requirements

- Docker with Compose v2 (`docker compose`)
- Node.js 24 and pnpm (`corepack enable` installs pnpm from Node)
- Optional: `make` (Linux, macOS, WSL) for the shortcuts below. Every command also works without it.

### First run

From the repository root:

```bash
cp .env.example .env          # once; Compose reads its settings from .env
docker compose up -d --build --wait
```

`--wait` returns when every service reports healthy. `.env.example` lists every variable with a
working local value. Change `GATEWAY_PORT` there if port 8080 is taken.

Then create the tables and load the demo data:

```bash
make db      # wallet: Alembic migrations, other services: tables from their models
make seed    # demo wallets and transactions
```

Or start everything, prepare the data and run a quick check in one go: `make demo`.

### Start and stop

| | Command | `make` |
|---|---|---|
| Start (rebuilds changed images) | `docker compose up -d --build --wait` | `make up` |
| Stop, keep the data | `docker compose down` | `make down` |
| Show the containers | `docker compose ps` | `make ps` |

The `auth`, `lotto`, `betting` and `admin` source folders are mounted into their containers, so
code changes reload on their own. `wallet` and `gateway` need a rebuild after a change:
`docker compose up -d --build wallet` (or `gateway`). After a change to a service's
`requirements.txt`, rebuild that service the same way.

### Reset the databases

```bash
docker compose down -v        # or: make clean
docker compose up -d --build --wait
```

`-v` deletes the PostgreSQL and RabbitMQ volumes. The per-service databases and users are created by
[`docker/postgres/init-databases.sql`](docker/postgres/init-databases.sql), which only runs when the
PostgreSQL volume is empty, so a reset is also how you apply a change to that file. Run `make db`
and `make seed` again afterwards.

### Logs

```bash
docker compose logs -f wallet         # one service; or: make logs s=wallet
docker compose logs -f                # everything;  or: make logs
docker compose logs --tail 100 auth   # the last 100 lines
```

### Frontend

```bash
cd frontend
pnpm install
pnpm dev
```

The app runs at <http://localhost:3000>. The Vite dev server forwards `/api` to the gateway at
`http://localhost:<GATEWAY_PORT>`, reading `GATEWAY_PORT` from the root `.env` (8080 if unset). The
browser only talks to `localhost:3000`, so there is no CORS setup to do.

Until POL-53 replaces them with HTTP calls, the functions in `frontend/src/api/` still read the mock
data in `frontend/public/mock/db.json`, so most pages work without the backend running.

Other scripts: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm format`, `pnpm check`.

If the native Biome binary can't run (Windows Smart App Control blocks the unsigned `biome.exe`),
`pnpm check:docker` runs the same check from Biome's Docker image, and `pnpm check:docker --write`
applies the fixes. The frontend's `.gitattributes` checks files out with LF, which Biome expects,
also on Windows with `core.autocrlf=true`.

### Calling the API by hand

Protected endpoints need a JWT. For local testing, `make token-player` and `make token-admin`
(or `python3 scripts/dev_token.py player`) print a token for the demo users:

```bash
curl http://localhost:8080/api/wallet/v1/wallets/me -H "Authorization: Bearer $(make -s token-player)"
```

### Tests

- A Python service: `cd <service> && tox` (format, lint, mypy, unit tests), or `tox -e ut` for the tests only.
- The gateway: `make test-gateway`. See [`gateway/README.md`](gateway/README.md).
- The frontend: `cd frontend && pnpm test`.
