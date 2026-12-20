import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import {
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useNavigate,
  useSearch,
} from "@tanstack/react-router"
import {
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronRight,
  CircleDashed,
  Code,
  FlaskConical,
  Hourglass,
  MessageSquare,
  OctagonAlert,
  RefreshCw,
  Search,
  Shield,
  SunMoon,
} from "lucide-react"
import { lazy, Suspense, useEffect } from "react"
import { createRoot } from "react-dom/client"
import { TooltipProvider } from "@/components/ui/tooltip"
import {
  agentName,
  asset,
  brand,
  config,
  names,
  statuses,
  switchMode,
  type View,
  views,
} from "./brand"
import { http, type Issue, RequestFailure, type Snapshot, type Source } from "./data"

const Hierarchy = lazy(async () => ({ default: (await import("./hierarchy")).Hierarchy }))
const Detail = lazy(async () => ({ default: (await import("./detail")).Detail }))
import "./style.css"

const api = import.meta.env.VITE_FACTORY_API
const source: Source = api ? http(api) : (await import("./fixtures")).fixture()
const client = new QueryClient()
type Params = {
  view?: View
  issue?: string
  q?: string
  status?: string
  agent?: string
  priority?: string
  epicId?: string
  project?: string
  page?: number
}
const root = createRootRoute()
const home = createRoute({
  getParentRoute: () => root,
  path: "/",
  component: App,
  validateSearch: (s: Record<string, unknown>): Params => {
    const str = (key: string) => (typeof s[key] === "string" ? (s[key] as string) : undefined)
    return {
      view: Object.hasOwn(views, str("view") ?? "")
        ? (s.view as View)
        : views.overview
          ? "overview"
          : "issues",
      issue: str("issue"),
      q: str("q"),
      status: str("status"),
      agent: str("agent"),
      project: str("project"),
      epicId: str("epicId"),
      priority: str("priority"),
      page: Number.isSafeInteger(s.page) && Number(s.page) > 0 ? Number(s.page) : 1,
    }
  },
})
const router = createRouter({ routeTree: root.addChildren([home]) })
const refresh = () => client.invalidateQueries({ queryKey: ["factory"] })
if (!api) window.addEventListener("factory-update", refresh)
const age = (at: string) => {
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(at)) / 60000))
  return m < 1
    ? "now"
    : m < 60
      ? m + "m"
      : m < 1440
        ? Math.floor(m / 60) + "h"
        : Math.floor(m / 1440) + "d"
}
function App() {
  const snapshot = useQuery({
    queryKey: ["factory"],
    queryFn: ({ signal }) => source.read(signal),
    refetchInterval: api ? config.refreshSeconds * 1000 : false,
    retry: false,
    structuralSharing: false,
  })
  const denied =
    snapshot.error instanceof RequestFailure && [401, 403].includes(snapshot.error.status)
  if (!snapshot.data || denied)
    return (
      <main role="status">
        {snapshot.isPending ? (
          <>{brand.loading && <img alt="" src={asset(brand.loading)} />}Loading…</>
        ) : (
          <>
            {snapshot.error instanceof RequestFailure
              ? snapshot.error.message
              : "Tracker unavailable."}{" "}
            <button className="minor" onClick={() => snapshot.refetch()}>
              Retry
            </button>
          </>
        )}
      </main>
    )
  return <Factory data={snapshot.data} stale={snapshot.isError} />
}
function Factory({ data, stale }: { data: Snapshot; stale: boolean }) {
  const params = useSearch({ strict: false }) as Params
  const { view = "overview", q = "", status, agent, priority, issue, project } = params
  const navigate = useNavigate()
  const go = (search: Params, replace = false) => navigate({ to: "/", search, replace })
  const filter = (s: Params) => go({ ...params, page: 1, ...s }, !!s.q)
  const open = (id: string) => go({ ...params, issue: id })
  const { issues, viewer } = data
  const current = issues.find((x) => x.id === issue)
  useEffect(() => {
    document.title = [current?.title ?? views[view][0], brand.subtitle, brand.name].join(" · ")
  }, [current, view])
  const assigned = (x: Issue) => x.agent || x.assignee
  const agents = [...new Set(issues.map(assigned).filter(Boolean))]
  const projects = [...new Set(issues.map((x) => x.project).filter((a): a is string => !!a))]
  const details = useQuery({
    queryKey: ["factory", "detail", issue],
    queryFn: ({ signal }) => source.detail!(issue!, signal),
    enabled: !!(source.detail && current),
    refetchInterval: config.refreshSeconds * 1000,
    retry: false,
  })
  const label = (v: View) => views[v]?.[0]
  const widget = (id: (typeof config.widgets)[number]) => config.widgets.includes(id)
  const icons = {
    circle: CircleDashed,
    alert: OctagonAlert,
    clock: Hourglass,
    check: CheckCircle2,
    dot: CircleDashed,
  }
  const badge = (cfg: { icon?: keyof typeof icons } | undefined) => {
    const Icon = cfg?.icon && icons[cfg.icon]
    return Icon ? <Icon /> : null
  }
  const filtered = issues.filter(
    (x) =>
      (!params.epicId || params.epicId === x.epicId) &&
      (!status || status === x.status) &&
      (!agent || agent === assigned(x)) &&
      (!project || project === x.project) &&
      (!priority || priority === x.priority) &&
      (!q ||
        [x.title, x.id, x.epic, x.project, x.agent, x.assignee, x.description]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase())),
  )
  const list =
    view === "waiting"
      ? issues.filter((i) => i.status === "waiting")
      : view === "dependencies"
        ? issues.filter((i) => i.blockers.length)
        : filtered
  const page = Math.min(params.page || 1, Math.ceil(list.length / 50) || 1)
  const subset = list.slice(50 * (page - 1), page * 50)
  const summary = view === "overview"
  const progress = new Map<string, { title: string; total: number; done: number }>()
  if (summary)
    for (const row of issues) {
      if (row.kind === "epic" || (!row.epicId && row.epic === "Ungrouped")) continue
      const key = row.epicId ?? row.epic
      const group = progress.get(key) ?? { title: row.epic, total: 0, done: 0 }
      group.total++
      if (row.status === "closed") group.done++
      progress.set(key, group)
    }
  const table = (rows: Issue[]) => (
    <div className="issue-list">
      <div className="row columns">
        <span>{names.issue}</span>
        <span>Status</span>
        <span>{names.agent}</span>
        <span>{view === "dependencies" ? "Blocked by" : "Priority"}</span>
      </div>
      {rows.map((x) => (
        <button className="row" key={x.id} onClick={() => open(x.id)}>
          <span className="subject">
            <small>
              {x.id} · {x.project || x.epic}
              {x.phase && (
                <span style={{ color: config.phases[x.phase]?.colour }}>
                  {" "}
                  · {config.phases[x.phase]?.label ?? x.phase}
                </span>
              )}{" "}
              {x.comments.length > 0 && (
                <>
                  <MessageSquare size={12} /> {x.comments.length}
                </>
              )}
            </small>
            {x.title}
          </span>
          <span>
            <span
              style={{ color: config.statuses[x.status]?.colour }}
              className={"pill " + x.status}
            >
              {badge(config.statuses[x.status])}
              {statuses[x.status]}
            </span>
          </span>
          <span className="agent">
            <Bot />
            {agentName(assigned(x))}
          </span>
          {view === "dependencies" ? (
            <span>{x.blockers.join(", ")}</span>
          ) : (
            <span className={"priority " + x.priority}>
              {badge(config.priorities[x.priority]) ?? (
                <i style={{ background: config.priorities[x.priority]?.colour }} />
              )}
              {config.priorities[x.priority]?.label ?? x.priority}
            </span>
          )}
        </button>
      ))}
      {!rows.length && (
        <p className="empty">
          {brand.empty && <img alt="" src={asset(brand.empty)} />}No matching issues.
        </p>
      )}
    </div>
  )
  const activity = (
    <div className="feed">
      {data.activity.slice(0, summary ? 6 : undefined).map(({ actor, action, id, at }, i) => (
        <button key={i} onClick={() => open(id)}>
          <span className="avatar">{actor.slice(0, 1)}</span>
          <span>
            <b>{actor}</b> {action} <strong>{id}</strong>
          </span>
          <time title={new Date(at).toLocaleString()}>{age(at)}</time>
        </button>
      ))}
      {!data.activity.length && <p className="empty">No activity yet.</p>}
    </div>
  )
  const total = (s: string) => issues.filter((i) => i.status === s).length
  return (
    <div className="shell">
      <aside>
        <div className="logo">
          {brand.logo ? <img src={asset(brand.logo)} alt={brand.name} /> : <b>{brand.name}</b>}
          <span>{brand.subtitle}</span>
        </div>
        <nav>
          {(Object.keys(views) as View[]).map((v) => {
            const [label, Icon] = views[v]
            return (
              <a
                key={v}
                href={"/?view=" + v}
                aria-current={v === view ? "page" : undefined}
                onClick={(e) => {
                  if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
                    e.preventDefault()
                    go(v === "issues" ? { view: v, ...config.defaultFilters } : { view: v })
                  }
                }}
              >
                <Icon />
                {label}
                {v === "waiting" && <em>{total("waiting")}</em>}
              </a>
            )
          })}
          {config.links.documentation && <a href={config.links.documentation}>Documentation</a>}
          {config.links.support && <a href={config.links.support}>Support</a>}
        </nav>
        <div className="person">
          <span className="avatar">{viewer.name.slice(0, 1)}</span>
          {viewer.name}
        </div>
      </aside>
      <div className="workspace">
        <header>
          <form
            className="search"
            key={view + q}
            onSubmit={(e) => {
              e.preventDefault()
              go({ view: "issues", q: String(new FormData(e.currentTarget).get("q") || "") })
            }}
          >
            <Search />
            <input
              name="q"
              aria-label="Search issues"
              placeholder={"Search issues or " + names.agent.toLowerCase() + "s…"}
              defaultValue={q}
            />
          </form>
          {config.theme.allowModeSwitch && (
            <button className="minor" aria-label="Switch colour mode" onClick={switchMode}>
              <SunMoon />
            </button>
          )}
          {!api && source.simulate ? (
            <button
              className="minor"
              title="Simulate an agent update to CF-101"
              onClick={() => {
                source.simulate?.()
                refresh()
              }}
            >
              <FlaskConical />
              Demo · Simulate update
            </button>
          ) : (
            <button className="minor" onClick={() => refresh()}>
              <RefreshCw />
              Refresh
            </button>
          )}
        </header>
        <main>
          {stale && <p role="alert">Updates paused. Showing the last successful snapshot.</p>}
          <h1>{label(view)}</h1>
          {summary && (
            <div className="dashboard">
              <div className="metrics">
                {config.metrics.map((s) => {
                  const Icon =
                    icons[
                      config.statuses[s]?.icon ??
                        (
                          {
                            in_progress: "circle",
                            closed: "check",
                            blocked: "alert",
                            waiting: "clock",
                            open: "dot",
                          } as const
                        )[s]
                    ]
                  return (
                    <button
                      className={"card " + s}
                      key={s}
                      onClick={() => go({ view: "issues", status: s })}
                    >
                      <span>
                        <Icon style={{ color: config.statuses[s]?.colour }} />
                        {statuses[s]}
                      </span>
                      <b>{total(s)}</b>
                      <ChevronRight />
                    </button>
                  )
                })}
              </div>
              <div
                className="split"
                style={{
                  order:
                    Math.min(...config.widgets.map((w, i) => (w === "progress" ? 3 : i)), 3) + 1,
                }}
              >
                {widget("work") && (
                  <section className="card" style={{ order: config.widgets.indexOf("work") }}>
                    <h2>
                      Unresolved work
                      <button onClick={() => go({ view: "issues" })}>
                        All issues <ArrowRight />
                      </button>
                    </h2>
                    {table(issues.filter((x) => x.status !== "closed").slice(0, 6))}
                  </section>
                )}
                {widget("activity") && views.activity && (
                  <section className="card" style={{ order: config.widgets.indexOf("activity") }}>
                    <h2>
                      Recent activity
                      <button aria-label="All activity" onClick={() => go({ view: "activity" })}>
                        <ArrowRight />
                      </button>
                    </h2>
                    {activity}
                  </section>
                )}
              </div>
              {widget("progress") && views.epics && progress.size > 0 && (
                <section className="card" style={{ order: config.widgets.indexOf("progress") + 1 }}>
                  <h2>
                    Epic progress
                    <button onClick={() => go({ view: "epics" })}>
                      All epics <ArrowRight />
                    </button>
                  </h2>
                  <div className="progress">
                    {[...progress].slice(0, 3).map(([id, { title, total, done }]) => (
                      <button
                        key={id}
                        onClick={() =>
                          go(
                            id === title
                              ? { view: "issues", q: title }
                              : { view: "issues", epicId: id },
                          )
                        }
                      >
                        {title}
                        <small>
                          {done} / {total}
                        </small>
                        <progress value={done} max={total} />
                      </button>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
          {view === "issues" && (
            <div className="filters">
              {Object.entries({
                status: statuses,
                agent: Object.fromEntries(agents.map((a) => [a, agentName(a)])),
                ...(projects.length
                  ? { project: Object.fromEntries(projects.map((a) => [a, a])) }
                  : {}),
                priority: {
                  critical: "Critical",
                  high: "High",
                  medium: "Medium",
                  low: "Low",
                  backlog: "Backlog",
                },
              }).map(([name, options]) => (
                <select
                  aria-label={name}
                  key={name}
                  value={params[name as keyof Params] || ""}
                  onChange={(e) => filter({ [name]: e.target.value || undefined })}
                >
                  <option value="">Any {name === "project" ? names.project : name}</option>
                  {Object.entries(options).map(([s, label]) => (
                    <option key={s} value={s}>
                      {label}
                    </option>
                  ))}
                </select>
              ))}
              <button className="minor" onClick={() => go({ view: "issues" })}>
                Clear{q ? " “" + q + "”" : ""}
              </button>
              <span>{list.length} issues</span>
            </div>
          )}
          {["issues", "dependencies", "waiting"].includes(view) && (
            <section className="card">
              {table(subset)}
              {list.length > 50 && (
                <div className="line">
                  <button
                    className="minor"
                    disabled={page === 1}
                    onClick={() => filter({ page: page - 1 })}
                  >
                    Previous
                  </button>
                  {page} / {Math.ceil(list.length / 50)}
                  <button
                    className="minor"
                    disabled={page * 50 >= list.length}
                    onClick={() => filter({ page: page + 1 })}
                  >
                    Next
                  </button>
                </div>
              )}
            </section>
          )}
          {view === "activity" && <section className="card">{activity}</section>}
          {view === "agents" && (
            <div className="agents">
              {agents.map((a) => {
                const profile = config.agents[a]
                const Icon =
                  profile?.icon === "code" ? Code : profile?.icon === "review" ? Shield : Bot
                return (
                  <button key={a} className="card" onClick={() => go({ view: "issues", agent: a })}>
                    {profile?.avatar ? (
                      <img alt="" src={asset(profile.avatar)} />
                    ) : (
                      <Icon style={{ color: profile?.colour }} />
                    )}
                    {agentName(a)}
                    <small>
                      {profile?.category} {profile?.description}
                    </small>
                    <small>
                      {issues.filter((i) => assigned(i) === a && i.status !== "closed").length}{" "}
                      unresolved issues
                    </small>
                  </button>
                )
              })}
            </div>
          )}
          {(view === "epics" || view === "timeline") && (
            <Suspense fallback="Loading…">
              <Hierarchy issues={issues} open={open} chart={view === "timeline"} />
            </Suspense>
          )}
        </main>
      </div>
      {issue && (
        <Suspense fallback="Loading…">
          <Detail
            key={issue}
            issue={current && source.detail ? details.data : current}
            loading={!!(source.detail && current && details.isPending)}
            failed={!!(source.detail && current && details.isError)}
            viewer={viewer}
            all={issues}
            source={source}
            open={open}
            close={() => go({ ...params, issue: undefined })}
            refresh={refresh}
          />
        </Suspense>
      )}
    </div>
  )
}
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={client}>
    <TooltipProvider>
      <RouterProvider router={router} />
    </TooltipProvider>
  </QueryClientProvider>,
)
