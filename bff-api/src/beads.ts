import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js"
import { z } from "zod"
import type { Settings } from "./config.js"

const row = z.object({
  id: z.string(),
  title: z.string(),
  status: z.string(),
  priority: z.number().default(2),
  issue_type: z.string().optional(),
  parent: z.string().optional(),
  description: z.string().optional(),
  acceptance_criteria: z.string().optional(),
  assignee: z.string().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  closed_at: z.string().optional(),
  started_at: z.string().optional(),
  dependencies: z
    .array(
      z.object({
        type: z.string().optional(),
        dependency_type: z.string().optional(),
        depends_on_id: z.string().optional(),
        id: z.string().optional(),
      }),
    )
    .nullish(),
  metadata: z
    .object({
      phase: z.string().optional(),
      project: z.string().optional(),
      agent: z.string().optional(),
      attempt: z.string().optional(),
      mode: z.string().optional(),
      session: z.string().optional(),
    })
    .nullish(),
  comments: z
    .array(z.object({ author: z.string(), text: z.string(), created_at: z.string() }))
    .nullish(),
})
export type Row = z.infer<typeof row>
export interface Backend {
  list(): Promise<Row[]>
  ready(): Promise<string[]>
  show(issue: string): Promise<Row>
  comment(issue: string, message: string, actor: string): Promise<void>
}
const tools = ["beads_list", "beads_ready", "beads_show", "beads_comment"] as const
export function mcp(url: URL): Backend {
  // Stateless HTTP. Close each client even on a failed handshake or tool error.
  async function call(name: (typeof tools)[number], args: Record<string, string> = {}) {
    const client = new Client({ name: "beadbox-web", version: "0.1.0" })
    const transport = new StreamableHTTPClientTransport(url, { requestInit: { redirect: "error" } })
    const signal = AbortSignal.timeout(15000)
    try {
      await client.connect(transport, { signal })
      const result = await client.callTool({ name, arguments: args }, undefined, { signal })
      if (result.isError) throw Error("MCP operation failed")
      const payload =
        result.structuredContent ??
        JSON.parse(
          z
            .tuple([z.object({ type: z.literal("text"), text: z.string() })])
            .parse(result.content)[0].text,
        )
      return z.record(z.string(), z.unknown()).parse(payload)
    } finally {
      await client.close()
    }
  }
  return {
    list: async () => row.array().parse((await call("beads_list")).result),
    ready: async () =>
      z
        .array(z.object({ id: z.string() }))
        .parse((await call("beads_ready")).result)
        .map((v) => v.id),
    show: async (issue) => row.parse(await call("beads_show", { issue })),
    comment: async (issue, message, actor) => {
      await call("beads_comment", { issue, message, actor })
    },
  }
}
export function mock(): Backend {
  const now = new Date().toISOString()
  const rows: Row[] = ["Prepare release", "Update changelog", "Review changes"].map((title, i) => ({
    id: "demo-" + (i + 1),
    title,
    status: i === 1 ? "in_progress" : "open",
    priority: 2,
    issue_type: i ? "task" : "epic",
    parent: i ? "demo-1" : undefined,
    created_at: now,
    updated_at: now,
    metadata: { project: "Example", agent: "writer" },
    comments: [],
    dependencies: i === 2 ? [{ type: "blocks", depends_on_id: "demo-2" }] : [],
  }))
  const find = (id: string) => {
    const item = rows.find((x) => x.id === id)
    if (!item) throw Error("Missing")
    return item
  }
  return {
    list: async () => rows,
    ready: async () => ["demo-2"],
    show: async (id) => find(id),
    comment: async (id, text, author) => {
      const item = find(id)
      item.updated_at = new Date().toISOString()
      item.comments!.push({ text, author, created_at: item.updated_at })
    },
  }
}

export function summaries(rows: Row[], ready: Set<string>, cfg: Settings) {
  const byId = new Map(rows.map((r) => [r.id, r]))
  return rows.map((r) => {
    const meta = r.metadata ?? {}
    const deps = (r.dependencies ?? []).map((d) => ({
      id: d.depends_on_id ?? d.id,
      type: d.type ?? d.dependency_type,
    }))
    const parentId = r.parent ?? deps.find((d) => d.type === "parent-child")?.id
    const blockers = deps.flatMap((d) => (d.type === "blocks" && d.id ? [d.id] : []))
    const group = meta.phase ? cfg.phases[meta.phase]?.group : undefined
    const blocked = blockers.some((id) => byId.get(id)?.status !== "closed")
    const status =
      r.status === "closed"
        ? "closed"
        : group === "waiting"
          ? "waiting"
          : blocked || group === "blocked" || r.status === "blocked"
            ? "blocked"
            : r.status === "in_progress"
              ? "in_progress"
              : "open"
    return {
      id: r.id,
      title: r.title,
      kind: r.issue_type ?? "task",
      description: r.description ?? "",
      status,
      lifecycle: r.status,
      priority: ["critical", "high", "medium", "low", "backlog"][r.priority] ?? "medium",
      epicId: parentId,
      epic: parentId ? (byId.get(parentId)?.title ?? parentId) : "Ungrouped",
      project: meta.project,
      agent: meta.agent,
      assignee: r.assignee ?? "",
      phase: meta.phase,
      mode: meta.mode,
      attempt: meta.attempt,
      session: meta.session,
      blockers,
      ready: ready.has(r.id),
      created: r.created_at,
      updated: r.updated_at,
      started: r.started_at,
      closed: r.closed_at,
      comments: [],
    }
  })
}
