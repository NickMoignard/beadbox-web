import { readFileSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { parse } from "yaml"
import { z } from "zod"

const text = z.string().trim().min(1).max(128)
const colour = z.string().regex(/^#[0-9a-f]{6}$/i)
const asset = z.string().regex(/^assets\/[a-zA-Z0-9_-]+\.(png|webp|jpg|svg)$/)
const key = z
  .string()
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,80}$/)
  .refine((s) => !Object.hasOwn(Object.prototype, s))
const palette = z
  .strictObject({
    primary: colour,
    background: colour,
    foreground: colour,
    surface: colour,
    border: colour,
    muted: colour,
    rail: colour,
    accent: colour,
  })
  .partial()
const font = z.string().regex(/^[\w ,."'-]{1,150}$/)
const view = z.enum([
  "overview",
  "issues",
  "epics",
  "timeline",
  "dependencies",
  "agents",
  "waiting",
  "activity",
])
const state = z.enum(["in_progress", "closed", "open", "blocked", "waiting"])
const badge = z.strictObject({
  label: text.optional(),
  colour: colour.optional(),
  icon: z.enum(["circle", "alert", "clock", "check", "dot"]).optional(),
})
const link = z.url({ protocol: /^https?$/ }).refine((v) => {
  const u = new URL(v)
  return !u.username && !u.password
})
export const schema = z
  .strictObject({
    version: z.literal(1),
    application: z
      .strictObject({
        name: text.default("Beadbox Web"),
        subtitle: text.default("Issue tracker"),
        description: text.default("Shared issue tracking for Beads"),
        logo: asset.optional(),
        favicon: asset.optional(),
        loading: asset.optional(),
        empty: asset.optional(),
      })
      .prefault({}),
    theme: z
      .strictObject({
        defaultMode: z.enum(["light", "dark", "system"]).default("system"),
        allowModeSwitch: z.boolean().default(true),
        light: palette.default({}),
        dark: palette.default({}),
        radius: z.number().int().min(0).max(32).default(14),
        density: z.enum(["compact", "regular"]).default("regular"),
        sidebar: z.enum(["solid", "gradient"]).default("gradient"),
      })
      .prefault({}),
    typography: z
      .strictObject({ body: font.optional(), heading: font.optional(), mono: font.optional() })
      .default({}),
    navigation: z
      .partialRecord(
        view,
        z.strictObject({
          enabled: z.boolean().optional(),
          label: text.optional(),
          order: z.number().int().optional(),
          icon: view.optional(),
        }),
      )
      .default({}),
    features: z
      .strictObject({
        comments: z.boolean().default(true),
        activity: z.boolean().default(true),
        dependencies: z.boolean().default(true),
        agentDashboard: z.boolean().default(false),
      })
      .prefault({}),
    terminology: z
      .strictObject({
        issue: text.default("Issue"),
        agent: text.default("Agent"),
        epic: text.default("Epic"),
        project: text.default("Project"),
      })
      .prefault({}),
    metrics: z.array(state).max(5).default(["in_progress", "blocked", "waiting", "closed"]),
    widgets: z
      .array(z.enum(["work", "activity", "progress"]))
      .max(3)
      .default(["work", "activity", "progress"]),
    statuses: z.partialRecord(state, badge).default({}),
    priorities: z
      .partialRecord(z.enum(["critical", "high", "medium", "low", "backlog"]), badge)
      .default({}),
    agents: z
      .record(
        key,
        z.strictObject({
          displayName: text,
          category: text.optional(),
          description: text.optional(),
          avatar: asset.optional(),
          colour: colour.optional(),
          icon: z.enum(["bot", "code", "review"]).optional(),
        }),
      )
      .default({}),
    phases: z
      .record(
        key,
        z.strictObject({
          label: text,
          group: z.enum(["pending", "active", "waiting", "done", "blocked"]),
          colour: colour.optional(),
        }),
      )
      .default({}),
    links: z
      .strictObject({
        documentation: link.optional(),
        support: link.optional(),
        sessions: link.optional(),
      })
      .default({}),
    refreshSeconds: z.number().int().min(2).max(300).default(5),
    defaultFilters: z
      .strictObject({ status: state.optional(), agent: text.optional(), project: text.optional() })
      .default({}),
  })
  .superRefine((c, ctx) => {
    if (c.navigation.issues?.enabled === false)
      ctx.addIssue({ code: "custom", message: "Issues must remain enabled" })
    for (const arr of [c.metrics, c.widgets])
      if (new Set(arr).size !== arr.length)
        ctx.addIssue({ code: "custom", message: "Duplicate dashboard entry" })
  })
export type Settings = z.infer<typeof schema>
export function loadConfig(path?: string) {
  const cfg = schema.parse(
    path ? parse(readFileSync(path, "utf8"), { maxAliasCount: 0 }) : { version: 1 },
  )
  const assets = new Map<string, Buffer>()
  if (path) {
    const base = realpathSync(dirname(path))
    const { logo, favicon, loading, empty } = cfg.application
    for (const name of [
      logo,
      favicon,
      loading,
      empty,
      ...Object.values(cfg.agents).map((a) => a.avatar),
    ]) {
      if (!name) continue
      const file = resolve(base, name)
      if (realpathSync(file) !== file) throw new Error("Asset symlinks are not supported")
      const bytes = readFileSync(file)
      if (bytes.length > 2_000_000) throw new Error("Asset exceeds 2 MB")
      assets.set(name, bytes)
    }
  }
  return { cfg, assets }
}
if (process.argv[2] === "--generate") {
  writeFileSync(
    "config/schema.json",
    JSON.stringify(z.toJSONSchema(schema, { io: "input" }), null, 2) + "\n",
  )
  writeFileSync("config/defaults.json", JSON.stringify(loadConfig().cfg, null, 2) + "\n")
}
