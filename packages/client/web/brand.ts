import {
  Activity,
  Bot,
  ChartGantt,
  GitBranch,
  Hourglass,
  Layers,
  LayoutDashboard,
  ListChecks,
} from "lucide-react"

const baseViews = {
  overview: ["Overview", LayoutDashboard],
  issues: ["Issues", ListChecks],
  epics: ["Epics", Layers],
  timeline: ["Timeline", ChartGantt],
  dependencies: ["Dependencies", GitBranch],
  agents: ["Agents", Bot],
  waiting: ["Waiting", Hourglass],
  activity: ["Activity", Activity],
} as const
export type View = keyof typeof baseViews
export const statuses = {
  in_progress: "In progress",
  blocked: "Blocked",
  waiting: "Waiting",
  open: "Open",
  closed: "Closed",
}

import type { Settings } from "../../../bff-api/src/config"
import defaults from "../../../config/defaults.json"

const api = import.meta.env.VITE_FACTORY_API
async function load(): Promise<Settings> {
  if (!api) return defaults as Settings
  try {
    const res = await fetch(api + "/config", { cache: "no-store", redirect: "error" })
    if (!res.ok) throw Error()
    return await res.json()
  } catch {
    document.body.textContent = "Configuration unavailable. Reload to try again."
    throw Error("Could not load configuration")
  }
}
export const config = await load()
export const brand = config.application
export const asset = (name: string) => "/branding/" + name
export const names = config.terminology
export const agentName = (id: string) => config.agents[id]?.displayName ?? (id || "Unassigned")
const enabled = (v: View) => {
  if (v === "agents" && !config.features.agentDashboard) return false
  if ((v === "activity" || v === "dependencies") && !config.features[v]) return false
  return config.navigation[v]?.enabled !== false
}
export const views = Object.fromEntries(
  (Object.keys(baseViews) as View[])
    .filter(enabled)
    .sort((a, b) => (config.navigation[a]?.order ?? 100) - (config.navigation[b]?.order ?? 100))
    .map((v) => [
      v,
      [
        config.navigation[v]?.label ?? baseViews[v][0],
        baseViews[config.navigation[v]?.icon ?? v][1],
      ],
    ]),
) as Record<View, [string, typeof Bot]>
for (const k of Object.keys(statuses) as (keyof typeof statuses)[])
  statuses[k] = config.statuses[k]?.label ?? statuses[k]
const doc = document.documentElement
const set = (key: string, value?: string) => {
  if (value) doc.style.setProperty("--" + key, value)
}
const query = matchMedia("(prefers-color-scheme: dark)")
const pref = "beadbox.web.mode"
function apply() {
  const mode =
    (config.theme.allowModeSwitch && localStorage.getItem(pref)) || config.theme.defaultMode
  const dark = mode === "dark" || (mode === "system" && query.matches)
  doc.classList.toggle("dark", dark)
  const palette = dark ? config.theme.dark : config.theme.light
  for (const [src, dest] of Object.entries({
    primary: "brand",
    foreground: "ink",
    surface: "paper",
    background: "canvas",
    border: "edge",
    rail: "rail",
    muted: "muted",
    accent: "accent",
  })) {
    doc.style.removeProperty("--" + dest)
    set(dest, palette[src as keyof typeof palette])
  }
}
export function switchMode() {
  localStorage.setItem(pref, doc.classList.contains("dark") ? "light" : "dark")
  apply()
}
query.addEventListener("change", apply)
apply()
set("type", config.typography.body)
set("heading", config.typography.heading)
set("code", config.typography.mono)
set("corner", config.theme.radius + "px")
doc.dataset.density = config.theme.density
doc.dataset.sidebar = config.theme.sidebar
const meta = document.createElement("meta")
meta.name = "description"
meta.content = brand.description
document.head.append(meta)
if (brand.favicon) {
  const icon = document.createElement("link")
  icon.rel = "icon"
  icon.href = asset(brand.favicon)
  document.head.append(icon)
}
for (const [status, bar] of Object.entries({
  in_progress: "working",
  closed: "done",
  blocked: "blocked",
  open: "waiting",
})) {
  const colour = config.statuses[status as keyof typeof statuses]?.colour
  if (colour)
    document.styleSheets[0]?.insertRule(`.upstream [data-style^="${bar}"] {stroke:${colour}}`)
}
