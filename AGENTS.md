# Working on Beadbox Web

Read CONTEXT.md, CONTEXT-MAP.md and the relevant docs/adr decisions first. Follow the local AGENTS.md when changing the web client or browser API.

- Keep the public tree generic. Use synthetic examples, neutral screenshots and portable paths. Keep deployment settings, real data, private links and credentials outside the checkout. Review new files, generated assets and author metadata before publishing.
- Use the existing workspace lockfile. Install with `bun install --frozen-lockfile --ignore-scripts`. Run `make test` and `bun run test:client` for shared component changes. Build and exercise `make image` when changing packaging.
- Treat the desktop client and server as upstream code. Isolate browser changes under packages/client/web or bff-api. Inspect upstream changes before merging, including hooks, workflows and dependency changes. Never enable inherited publishing jobs implicitly.
- Preserve the MIT licence and attribution. Keep domain language in context files and record consequential trade-offs as short numbered ADRs.
