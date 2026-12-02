.PHONY: up down logs test lint build prod format shots

up: ## Start the dev stack (web :5173, api :3000, db :5432)
	docker compose up --build

down: ## Stop the stack (add V=1 to also delete volumes)
	docker compose down $(if $(V),-v,)

logs: ## Tail logs from all services
	docker compose logs -f --tail=100

test: ## Run unit tests for web and api inside containers
	docker compose run --rm --no-deps web npm test
	docker compose run --rm --no-deps api npm test

lint: ## ESLint + Prettier check
	docker compose run --rm --no-deps web npm run lint
	docker compose run --rm --no-deps api npm run lint

format: ## Auto-format with Prettier
	docker compose run --rm --no-deps web npm run format
	docker compose run --rm --no-deps api npm run format

build: ## Build production images
	docker compose -f docker-compose.prod.yml build

prod: ## Run the production-like stack on :8080
	docker compose -f docker-compose.prod.yml up --build

shots: ## Headless screenshots into docs/screenshots (ONLY=name1,name2 to limit)
	docker compose --profile e2e run --rm --no-deps e2e
