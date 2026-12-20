# Connecting the tracker

Set BEADS_MCP_URL to the full HTTP endpoint reachable by the server, for example http://beads:8765/mcp on a Compose network. The service must accept that Host value and provide a compatible stateless MCP interface. A stock database alone cannot satisfy this contract. No URL selects a volatile demo backend.

| Tool | Arguments | Expected response |
|---|---|---|
| beads_list | none | All visible rows including closed issues |
| beads_ready | none | Rows with ready issue IDs |
| beads_show | issue | One issue and comments |
| beads_comment | issue, message, actor | Comment receipt |

List and ready results use structuredContent.result arrays. Object results can use structuredContent or one JSON text block. Check the runtime validator in bff-api/src/beads.ts for exact accepted fields. Return stable IDs, timestamps, numeric priorities and dependency types. The adapter projects selected metadata and distinguishes an assigned agent from the current assignee. A parent-child edge groups work. A blocks edge identifies a prerequisite.

Use /healthz for process checks and /readyz to exercise list and readiness reads. AUTH_MODE=local permits discussion under the fixed Local viewer identity if comments are enabled. Omitting this variable disables writes. The browser sends JSON to its own origin, receives no service credentials and has no route to arbitrary MCP calls. The host accepts loopback HTTP only. A shared deployment requires authenticated identities, project permissions, session revocation and isolated backend access before exposure.
