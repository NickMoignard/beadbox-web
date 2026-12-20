DOCKER ?= $(shell if test -S /var/run/docker.sock || ! command -v docker.exe >/dev/null; then echo docker; else echo docker.exe; fi)
IMAGE ?= beadbox-web:0.1.0
.PHONY: dev dev-full dev-live image check test
dev:
	bun run web:dev
dev-full dev-live:
	@set -e; if [ "$@" = "dev-live" ]; then export BEADS_MCP_URL="$${BEADS_MCP_URL:-http://127.0.0.1:8765/mcp}"; else unset BEADS_MCP_URL; fi; \
	AUTH_MODE=local ./bff-api/node_modules/.bin/tsx bff-api/src/index.ts & pid=$$!; \
	trap 'kill $$pid 2>/dev/null || true' EXIT; VITE_FACTORY_API=/api/v1 bun run web:dev
image:
	tar --exclude=node_modules --exclude=dist --exclude='.env*' -cf - .dockerignore docker/Dockerfile package.json bun.lock LICENSE THIRD-PARTY-NOTICES.md bff-api/package.json bff-api/tsconfig.json bff-api/src packages/client packages/server config/defaults.json | $(DOCKER) build -f docker/Dockerfile -t $(IMAGE) -
check:
	bun run web:check
	./node_modules/.bin/tsc -p bff-api --noEmit
test: check
	./node_modules/.bin/vitest run --config bff-api/vitest.config.ts
	bun run web:build
	bun run web:test
