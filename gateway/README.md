# gateway

OpenResty reverse proxy and API gateway, the single entry point to the backend
([ADR 004](../docs/ADR/004-Reverse-proxy.md)). It is the only container in
`docker-compose.yml` with a published port.

## What it does

- **Routing**: `/api/<service>/...` goes to `http://<service>:8000/api/...`, with the service
  segment removed and the query string kept (`/api/lotto/v1/games` -> lotto `/api/v1/games`).
  Services: `auth`, `lotto`, `betting`, `wallet`, `admin`, `notifications`. Upstreams are
  resolved per request through Docker DNS, so the gateway starts while services are down
  (a service that is down returns `502 {"detail": "Service unavailable"}`).
- **Blocked routes**: `/internal/*`, `/health/*`, `/api/<service>/internal/*`,
  `/api/<service>/health/*` and every unknown path return `404` and are never proxied.
  Services reach each other's `/internal` routes directly on the Compose network.
- **JWT**: HS256 tokens signed by auth with `JWT_SECRET`. The gateway checks the
  algorithm, signature, `exp` (required), `nbf`, `iss` (`politechlotto-auth`), `sub` and `role`.
  - Valid token: the request gets `X-User-Id` (`sub`), `X-User-Role` and `X-User-Roles` (`role`).
  - Those three headers sent by the client are always removed.
  - Protected route with a missing, invalid or expired token: `401 {"detail": ...}`.
  - Public routes work without a token; an invalid token there is ignored (guest).
    The list is in [`lua/gateway/public_routes.lua`](lua/gateway/public_routes.lua).
- **CORS**: `OPTIONS` requests are answered by the gateway (`204` for the allowed origin,
  `403` otherwise). Every response for the allowed origin, including the gateway's own
  401/404/429, gets the `Access-Control-*` headers; other origins get none.
- **Rate limits** (`limit_req`, only `POST` is counted, over the limit: `429`):

  | Route | Limit |
  |---|---|
  | `POST /api/auth/v1/token` | 5 / minute per IP |
  | `POST /api/auth/v1/token:refresh` | 10 / minute per IP |
  | `POST /api/betting/v1/coupons` | 30 / minute per user (`sub` of the token) |

## Layout

- `nginx.conf`: locations, rate limits, CORS headers.
- `conf/proxy.conf`: proxy settings shared by every `/api/<service>/` location.
- `lua/gateway/rewrite.lua`: rewrite phase handler (identity headers, JWT, URI rewrite).
- `lua/gateway/jwt.lua`: HS256 verification with the bundled `lua-resty-openssl`.
- `lua/gateway/public_routes.lua`: routes that do not need a token.
- `lua/gateway/cors.lua`, `lua/gateway/config.lua`: CORS decisions, environment.

## Environment variables

| Variable | Value in `.env.example` | |
|---|---|---|
| `JWT_SECRET` | `politechlotto-dev-secret-change-me-in-production` | Must be the same as auth's. If empty, every token is rejected. |
| `CORS_ALLOWED_ORIGIN` | `http://localhost:3000` | The frontend origin (exact match). |
| `GATEWAY_PORT` | `8080` | Host port (Compose only). |

See [`.env.example`](../.env.example).

## Running

From the repository root:

```bash
cp .env.example .env   # once
docker compose up -d --build
curl http://localhost:8080/api/wallet/v1/leaderboard
```

After changing `nginx.conf` or the Lua files: `docker compose up -d --build gateway`.

## Integration tests

The tests in `test/` send requests through the gateway running in Docker Compose.
`docker-compose.test.yml` replaces every service with an echo upstream
(`test/echo`) that returns the path and headers it received, and mounts
`test/realip.conf`, which makes the gateway take the client IP from
`X-Forwarded-For` (test only), so each rate-limit test acts as its own client IP.

```bash
# from the repository root, with .env in place (cp .env.example .env)
docker compose -f docker-compose.yml -f docker-compose.test.yml up -d --build \
    gateway auth lotto betting wallet admin notifications

cd gateway
tox                                # format, lint, mypy, it
tox -e it                          # integration tests only
GATEWAY_URL=http://localhost:18080 tox -e it   # if the gateway runs on another port

cd ..
docker compose -f docker-compose.yml -f docker-compose.test.yml down -v
```

`GATEWAY_URL`, `JWT_SECRET` and `CORS_ALLOWED_ORIGIN` must match the running gateway
(the values in `.env.example` do).
