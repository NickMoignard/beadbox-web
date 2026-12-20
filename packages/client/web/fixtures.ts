import type { Issue, Snapshot, Source } from "./data"

const rows = [
  ["Unify event streams", "in_progress", "Orion", "Event pipeline", "high"],
  ["Reconcile failed jobs", "blocked", "Nova", "Export service", "critical"],
  ["Review notification copy", "waiting", "Atlas", "Notifications", "medium"],
  ["Handle out-of-order events", "in_progress", "Vega", "Event pipeline", "high"],
  ["Add retry policy to export queue", "in_progress", "Nova", "Export service", "high"],
  ["Validate report time zones", "closed", "Orion", "Event pipeline", "medium"],
  ["Sync preferences across devices", "open", "Atlas", "Notifications", "low"],
  ["Rebuild export index", "closed", "Nova", "Export service", "high"],
  ["Confirm event retention period", "waiting", "Vega", "Event pipeline", "medium"],
  ["Show scheduled reminders", "blocked", "Atlas", "Notifications", "low"],
  ["Cache activity summaries", "closed", "Orion", "Event pipeline", "low"],
  ["Test duplicate requests", "in_progress", "Nova", "Export service", "medium"],
] as const
const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString()
export function seed(count: number = rows.length): Snapshot {
  const issues = Array.from({ length: count }, (_, i): Issue => {
    const [title, status, assignee, epic, priority] = rows[i % rows.length]
    return {
      id: "CF-" + (101 + i),
      title: i < rows.length ? title : title + " " + i,
      status,
      assignee,
      epic,
      priority,
      description:
        i === 0
          ? "Combine events from both feeds into one **ordered stream**. Ignore duplicate events and preserve the latest confirmed update when a connection drops."
          : "**" +
            title +
            "** for " +
            epic +
            ". Verify the change against the staging fixtures and record any unexpected behaviour here.",
      blockers: i === 1 ? ["CF-105"] : i === 9 ? ["CF-103"] : [],
      created: ago(3000 + i * 80),
      started: status === "open" ? undefined : ago(2000 + i * 15),
      closed: status === "closed" ? ago(2 + i * 13) : undefined,
      updated: ago(2 + i * 13),
      comments:
        i === 0
          ? [
              {
                author: "Orion",
                content: "The replay tests pass. Checking reconnect behaviour next.",
                at: ago(2),
              },
            ]
          : [],
    }
  })
  return {
    viewer: { name: "Demo viewer", canComment: true },
    issues,
    activity: issues.slice(0, 8).map(({ id, assignee, status, updated }) => ({
      id,
      actor: assignee,
      at: updated,
      action: {
        closed: "completed",
        waiting: "requested input on",
        in_progress: "started",
        blocked: "reported a blocker on",
        open: "queued",
      }[status],
    })),
  }
}
export function fixture(): Source {
  const large = import.meta.env.VITE_LOAD_TEST === "1"
  const key = "beadbox.web.demo.v1"
  const load = (): Snapshot => JSON.parse(localStorage.getItem(key) || "null") ?? seed()
  let data = large ? seed(10000) : load()
  if (!large)
    window.addEventListener("storage", (e) => {
      if (e.key === key) {
        data = load()
        window.dispatchEvent(new Event("factory-update"))
      }
    })
  function event(issue: Issue, actor: string, action: string) {
    issue.updated = ago(0)
    data.activity.unshift({ actor, action, id: issue.id, at: issue.updated })
    if (!large) localStorage.setItem(key, JSON.stringify(data))
  }
  return {
    read: async () => structuredClone(data),
    comment: async (id, content) => {
      const author = data.viewer.name
      const issue = data.issues.find((x) => x.id === id)!
      issue.comments.push({ author, content, at: ago(0) })
      event(issue, author, "commented on")
    },
    simulate: () => {
      const issue = data.issues[0]
      issue.status = issue.status === "closed" ? "in_progress" : "closed"
      issue.closed = issue.status === "closed" ? ago(0) : undefined
      event(issue, issue.assignee, issue.status === "closed" ? "completed" : "reopened")
    },
  }
}
