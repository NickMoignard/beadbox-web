# Development

Install dependencies as described in the root README. Install Playwright browsers with `bunx playwright install chromium firefox webkit`.

| Command | Purpose |
|---|---|
| make dev | Standalone Vite demo with synthetic data |
| make dev-full | Vite and local API with a volatile mock adapter |
| make dev-live | Vite and local API with BEADS_MCP_URL, defaulting to http://127.0.0.1:8765/mcp |
| make test | Type checks, service tests, standalone build and three browser engines |
| bun run test:client | Inherited client regressions |
| make image | Build the container with the same-origin HTTP adapter |

The dev proxy expects port 8080. Use only synthetic workspaces for testing. The browser suite uses IPv6 loopback ports 4281–4283. It covers permissions, denial, malformed responses, discussion, navigation, tab updates, compact widths, upstream components and a 10,000-issue list. Run `bff-api/node_modules/.bin/tsx bff-api/src/config.ts --generate` after editing the settings schema. Review both generated files.

For an integration check start a disposable MCP service, create an issue there and open it from the tracker. Submit a comment, reload, then verify its author through the service. Check that the workflow phase has not advanced. Restart the identical image with a different configuration and check its title, navigation and logo. Never use live data in screenshots or fixtures.
