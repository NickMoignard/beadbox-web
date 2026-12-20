import type { Bead } from "@/lib/types"
import { statuses } from "./brand"

export type Issue = Pick<Bead, "id" | "title" | "priority" | "assignee" | "description"> & {
  status: keyof typeof statuses
  epic: string
  kind?: string
  project?: string
  lifecycle?: string
  phase?: string
  attempt?: string
  mode?: string
  ready?: boolean
  session?: string
  acceptance?: string
  agent?: string
  epicId?: string
  blockers: string[]
  created: string
  started?: string
  closed?: string
  updated: string
  comments: { author: string; content: string; at: string }[]
}
export type Snapshot = {
  viewer: { name: string; canComment: boolean }
  issues: Issue[]
  activity: { actor: string; action: string; id: string; at: string }[]
}
export interface Source {
  read(signal: AbortSignal): Promise<Snapshot>
  detail?(id: string, signal: AbortSignal): Promise<Issue>
  comment(id: string, content: string): Promise<void>
  simulate?: () => void
}

export class RequestFailure extends Error {
  constructor(public status: number) {
    super(
      status === 401
        ? "Sign in to continue."
        : status === 403
          ? "Access denied."
          : "Could not reach the tracker.",
    )
  }
}
export function http(base: string): Source {
  const url = new URL(base, location.origin)
  if (url.origin !== location.origin || !base.startsWith("/") || url.search || url.hash)
    throw Error("Expected a same-origin API path")
  async function request(path: string, init: RequestInit) {
    const response = await fetch(url.pathname.replace(/\/$/, "") + path, {
      ...init,
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
    })
    if (!response.ok) throw new RequestFailure(response.status)
    return response
  }
  return {
    detail: async (id, signal) =>
      (await request("/issues/" + encodeURIComponent(id), { signal })).json(),
    read: async (signal) => parseSnapshot(await (await request("/snapshot", { signal })).json()),
    comment: async (id, content) => {
      await request("/issues/" + encodeURIComponent(id) + "/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      })
    },
  }
}

// Keep malformed snapshots out of the query cache, including truthy permission strings.
function parseSnapshot(data: Snapshot): Snapshot {
  const strings = (...xs: unknown[]) => xs.every((x) => typeof x === "string")
  if (
    typeof data.viewer?.name !== "string" ||
    typeof data.viewer.canComment !== "boolean" ||
    !Array.isArray(data.issues) ||
    !Array.isArray(data.activity) ||
    !data.activity.every((x) => strings(x.actor, x.action, x.id, x.at)) ||
    !data.issues.every(
      (x) =>
        strings(
          x.id,
          x.title,
          x.assignee,
          x.description,
          x.epic,
          x.priority,
          x.status,
          x.created,
          x.updated,
        ) &&
        x.id &&
        x.id !== "." &&
        x.id !== ".." &&
        Object.hasOwn(statuses, x.status) &&
        Array.isArray(x.blockers) &&
        x.blockers.every((id) => strings(id)) &&
        Array.isArray(x.comments) &&
        x.comments.every((c) => strings(c.author, c.at, c.content)),
    )
  ) {
    throw new Error("Unexpected snapshot format")
  }
  return data
}
