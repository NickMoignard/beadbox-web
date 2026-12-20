import { loadConfig } from "./config.js"
import { mcp, mock } from "./beads.js"
import { app } from "./server.js"
const env = process.env
const backend = env.BEADS_MCP_URL ? mcp(new URL(env.BEADS_MCP_URL)) : mock()
const server = await app(
  backend,
  loadConfig(env.BEADBOX_CONFIG),
  env.AUTH_MODE === "local",
  env.WEB_ROOT,
)
await server.listen({ host: env.HOST ?? "127.0.0.1", port: Number(env.PORT ?? 8080) })
console.log("Beadbox Web ready", env.BEADS_MCP_URL ? "MCP" : "Demo data")
