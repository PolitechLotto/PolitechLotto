# Local development and demo of the PolitechLotto backend.
# Everything runs in Docker Compose; the gateway is the only published port.

GATEWAY_PORT ?= 8080
export GATEWAY_PORT

COMPOSE      := docker compose
COMPOSE_TEST := docker compose -p politechlotto-test -f docker-compose.yml -f docker-compose.test.yml
URL          := http://localhost:$(GATEWAY_PORT)

# Services without Alembic migrations yet: their tables are created from the models.
# admin runs its migrations itself when the container starts.
MODEL_SERVICES := lotto betting

.DEFAULT_GOAL := help

.PHONY: help build up down clean logs ps db seed demo token-player token-admin \
	smoke test-gateway

help: ## List the targets
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F ':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'

build: ## Build all images
	$(COMPOSE) build

up: ## Start the whole backend in the background
	$(COMPOSE) up -d --build --wait

down: ## Stop everything (data is kept)
	$(COMPOSE) down

clean: ## Stop everything and delete the data volumes
	$(COMPOSE) down -v

logs: ## Follow the logs (make logs s=wallet for one service)
	$(COMPOSE) logs -f $(s)

ps: ## Show the containers
	$(COMPOSE) ps

db: ## Create the databases' tables (wallet: Alembic, lotto/betting: from models)
	$(COMPOSE) exec -T wallet alembic upgrade head
	@for service in $(MODEL_SERVICES); do \
		$(COMPOSE) exec -T $$service python - $$service < scripts/create_tables.py 2>/dev/null || echo "!! $$service: tables not created (check its requirements)"; \
	done

seed: ## Insert demo wallets and transactions
	$(COMPOSE) exec -T postgres psql -q -U wallet -d wallet < scripts/seed_wallet.sql
	@echo "Demo data ready."

demo: up db seed smoke ## Start everything, prepare the data and run a quick check
	@echo ""
	@echo "Gateway: $(URL)"
	@echo "Try:     curl $(URL)/api/wallet/v1/leaderboard"
	@echo "Token:   make token-player / make token-admin"

token-player: ## Print a dev JWT of the demo player
	@python3 scripts/dev_token.py player

token-admin: ## Print a dev JWT of the demo admin
	@python3 scripts/dev_token.py admin

smoke: ## Call a few endpoints through the gateway
	@PLAYER=$$(python3 scripts/dev_token.py player); ADMIN=$$(python3 scripts/dev_token.py admin); \
	set -x; \
	curl -s $(URL)/api/wallet/v1/leaderboard; echo; \
	curl -s $(URL)/api/wallet/v1/wallets/me -H "Authorization: Bearer $$PLAYER"; echo; \
	curl -s "$(URL)/api/wallet/v1/wallets/me/transactions?limit=3" -H "Authorization: Bearer $$PLAYER"; echo; \
	curl -s $(URL)/api/admin/v1/players -H "Authorization: Bearer $$ADMIN"; echo; \
	curl -s -o /dev/null -w "%{http_code} (no token -> 401)\n" $(URL)/api/wallet/v1/wallets/me; \
	curl -s -o /dev/null -w "%{http_code} (internal -> 404)\n" -X POST "$(URL)/internal/v1/wallets/x:charge"

test-gateway: ## Run the gateway integration tests (against echo upstreams)
	GATEWAY_PORT=$(GATEWAY_PORT) $(COMPOSE_TEST) up -d --build --wait gateway auth lotto betting wallet admin notifications
	cd gateway && python3 -m venv .venv && .venv/bin/pip install -q -r requirements-test.txt \
		&& GATEWAY_URL=$(URL) .venv/bin/python -m pytest -q; status=$$?; \
		cd .. && $(COMPOSE_TEST) down -v; exit $$status
