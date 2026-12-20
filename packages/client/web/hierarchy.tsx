import { useState } from "react"
import { EpicTree } from "@/components/epic-tree"
import { GanttChart } from "@/components/gantt-chart"
import { BrowserTree } from "@/lib/browser-tree"
import { buildGanttModel } from "@/lib/gantt-model"
import type { Bead, Epic } from "@/lib/types"
import type { Issue } from "./data"

export function Hierarchy({
  issues,
  open,
  chart,
}: {
  issues: Issue[]
  open: (id: string) => void
  chart: boolean
}) {
  const groups = new Map<string, Epic>()
  for (const item of issues) {
    const { id, title, description, status, priority, assignee, created, updated, epic } = item
    const createdAt = new Date(created)
    const bead: Bead = {
      id,
      title,
      description,
      status,
      priority,
      assignee,
      createdAt,
      updatedAt: new Date(updated),
      type: "task",
      startedAt: item.started ? new Date(item.started) : undefined,
      closedAt: item.closed ? new Date(item.closed) : undefined,
      comments: item.comments.map(({ author, content, at }, i) => ({
        id: String(i),
        author,
        content,
        timestamp: new Date(at),
      })),
    }
    if (item.kind === "epic") continue
    const key = item.epicId ?? epic
    let group = groups.get(key)
    if (!group) {
      group = {
        id: item.epicId ?? "group-" + groups.size,
        title: epic,
        type: "epic",
        status: "open",
        description: "",
        priority: "medium",
        assignee: "",
        comments: [],
        children: [],
      }
      groups.set(key, group)
    }
    group.children.push(bead)
  }
  const epics = [...groups.values()]
  const [expanded, set] = useState(new Set(epics.slice(0, 1).map((e) => e.id)))
  const toggle = (id: string) =>
    set((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const go = (id: string) =>
    epics.some((e) => e.id === id) && !issues.some((x) => x.id === id) ? toggle(id) : open(id)
  const now = Date.now()
  return (
    <BrowserTree.Provider value={true}>
      <div className="upstream">
        {chart ? (
          <GanttChart
            model={buildGanttModel(
              epics,
              Object.fromEntries(issues.map((x) => [x.id, x.blockers])),
              {
                status: [],
                statusAll: true,
                assignee: "all",
                priority: [],
                search: "",
                showMessages: false,
                showWaves: false,
                hasSpec: false,
                hasDeadline: false,
                rig: "all",
                grouped: false,
              },
              now,
            )}
            now={now}
            onOpenBead={go}
          />
        ) : (
          <EpicTree
            epics={epics}
            expandedEpics={expanded}
            onToggleEpic={toggle}
            onSetExpandedEpics={(ids) => set(new Set(ids))}
            onBeadClick={(item) => go(item.id)}
          />
        )}
      </div>
    </BrowserTree.Provider>
  )
}
