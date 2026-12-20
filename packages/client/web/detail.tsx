import * as Dialog from "@radix-ui/react-dialog"
import { useMutation } from "@tanstack/react-query"
import { Link2, Send, X } from "lucide-react"
import { useState } from "react"
import { SimpleMarkdown } from "@/components/simple-markdown"
import { agentName, config, names, statuses } from "./brand"
import type { Issue, Snapshot, Source } from "./data"

export function Detail({
  issue,
  loading,
  failed,
  viewer,
  source,
  refresh,
  close,
  open,
  all,
}: {
  loading: boolean
  failed: boolean
  issue?: Issue
  viewer: Snapshot["viewer"]
  source: Source
  refresh: () => Promise<void>
  close: () => void
  open: (id: string) => void
  all: Issue[]
}) {
  const [text, setText] = useState("")
  const [copy, setCopy] = useState("Copy link")
  const save = useMutation({
    mutationFn: () => source.comment(issue!.id, text.trim()),
    onError: refresh,
    onSuccess: async () => {
      setText("")
      await refresh()
    },
  })
  const blocked = all.filter((x) => issue && x.blockers.includes(issue.id))
  return (
    <Dialog.Root
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="veil" />
        <Dialog.Content className="drawer" aria-describedby={undefined}>
          <div className="line">
            <code>{issue?.id}</code>
            <button
              className="minor"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(location.href)
                  setCopy("Copied")
                } catch {
                  setCopy("Copy the address bar")
                }
              }}
            >
              <Link2 />
              {copy}
            </button>
            <Dialog.Close className="minor" aria-label="Close issue">
              <X />
            </Dialog.Close>
          </div>
          <Dialog.Title>
            {failed
              ? "Unable to load issue"
              : loading
                ? "Loading…"
                : (issue?.title ?? "Issue not found")}
          </Dialog.Title>
          {issue && !failed && (
            <>
              <dl>
                {Object.entries({
                  Status: statuses[issue.status],
                  Priority: config.priorities[issue.priority]?.label ?? issue.priority,
                  Lifecycle: issue.lifecycle,
                  Phase: issue.phase && (config.phases[issue.phase]?.label ?? issue.phase),
                  Attempt: issue.attempt,
                  Mode: issue.mode,
                  [names.project]: issue.project,
                  Ready: issue.ready === undefined ? undefined : issue.ready ? "Yes" : "No",
                  [names.agent]: agentName(issue.agent || issue.assignee),
                  Assignee: issue.agent && issue.assignee,
                  [names.epic]: issue.epic,
                })
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
              </dl>
              {issue.session && config.links.sessions && /^[a-zA-Z0-9_-]+$/.test(issue.session) && (
                <a
                  className="minor"
                  href={config.links.sessions.replace(/\/$/, "") + "/" + issue.session}
                >
                  Open session
                </a>
              )}
              {issue.acceptance && (
                <>
                  <h3>Acceptance criteria</h3>
                  <SimpleMarkdown blockImages content={issue.acceptance} className="prose" />
                </>
              )}
              <h3>Description</h3>
              <SimpleMarkdown blockImages content={issue.description} className="prose" />
              {config.features.dependencies &&
                issue.blockers.map((id) => (
                  <button key={id} className="minor" onClick={() => open(id)}>
                    Blocked by {id}
                  </button>
                ))}
              {config.features.dependencies &&
                blocked.map((x) => (
                  <button key={x.id} className="minor" onClick={() => open(x.id)}>
                    Blocks {x.id}
                  </button>
                ))}
              {config.features.comments && (
                <>
                  <h3>Comments ({issue.comments.length})</h3>
                  {issue.comments.map(({ author, content, at }, i) => (
                    <article key={at + i}>
                      <b>{author}</b> · {new Date(at).toLocaleString()}
                      <SimpleMarkdown blockImages content={content} className="prose" />
                    </article>
                  ))}
                  {viewer.canComment ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault()
                        if (text.trim() && !save.isPending) save.mutate()
                      }}
                    >
                      <textarea
                        aria-label="Comment"
                        placeholder="Write a comment…"
                        value={text}
                        disabled={save.isPending}
                        maxLength={4000}
                        onChange={(e) => setText(e.target.value)}
                      />
                      {save.isError && (
                        <p role="alert">
                          Could not confirm delivery. Check the discussion before retrying.
                        </p>
                      )}
                      <button className="primary" disabled={!text.trim() || save.isPending}>
                        <Send />
                        Post comment
                      </button>
                    </form>
                  ) : (
                    <p>View only</p>
                  )}
                </>
              )}
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
