import { expect, it, afterEach, vi } from "vitest"
import { app } from "../src/server"
import { mock, mcp, summaries } from "../src/beads"
import { loadConfig, schema } from "../src/config"
import { Client } from "@modelcontextprotocol/sdk/client/index.js"
import { readFileSync } from "node:fs"

afterEach(() => {
  vi.restoreAllMocks()
})
it("loads packaged defaults and rejects unsafe or unknown settings", () => {
  expect(loadConfig().cfg).toEqual(JSON.parse(readFileSync("config/defaults.json", "utf8")))
  expect(loadConfig("config/examples/minimal/config.yaml").cfg.application.name).toBe(
    "Project board",
  )
  for (const patch of [
    { version: 2 },
    { secret: "password" },
    { navigation: { issues: { enabled: false } } },
    { application: { logo: "assets/../hidden.png" } },
    { links: { support: "javascript:alert(1)" } },
    { theme: { dark: { primary: "red;display:none" } } },
  ]) {
    expect(schema.safeParse({ version: 1, ...patch }).success).toBe(false)
  }
})
it("serves referenced assets only and restricts comments even in local mode", async () => {
  const server = await app(mock(), loadConfig("config/examples/custom-brand/config.yaml"), true)
  expect((await server.inject("/api/v1/config")).json().application.name).toBe("Harbor")
  expect((await server.inject("/branding/assets/harbor.svg")).statusCode).toBe(200)
  for (const url of ["/branding/config.yaml", "/control", "/mcp", "/api/v1/issues/unknown"])
    expect((await server.inject(url)).statusCode).toBe(404)
  expect((await server.inject("/api/v1/me")).json().canComment).toBe(false)
  expect(
    (
      await server.inject({
        method: "POST",
        url: "/api/v1/issues/demo-1/comments",
        headers: { origin: "http://localhost:80" },
        payload: { content: "test" },
      })
    ).statusCode,
  ).toBe(403)
  await server.close()
})
it("restricts writes to same origin, valid issue IDs and server-chosen authors", async () => {
  const backend = mock()
  const server = await app(backend, loadConfig(), true)
  const post = (payload: object, origin = "http://localhost:8080") =>
    server.inject({
      method: "POST",
      url: "/api/v1/issues/demo-2/comments",
      headers: { host: "localhost:8080", origin },
      payload,
    })
  const comment = vi.spyOn(backend, "comment")
  expect((await post({ content: "hello" }, "https://untrusted.invalid")).statusCode).toBe(403)
  expect((await post({ content: "hello", actor: "admin" })).statusCode).toBe(400)
  expect((await post({ content: " " })).statusCode).toBe(400)
  expect((await post({ content: " hello " })).statusCode).toBe(204)
  expect(comment).toHaveBeenCalledExactlyOnceWith("demo-2", "hello", "Local viewer")
  expect((await server.inject("/api/v1/issues/demo-2/comments")).json()[0].content).toBe("hello")
  await server.close()
})
it("coalesces snapshot reads, maps workflow and avoids issue calls on list", async () => {
  const backend = mock()
  const list = vi.spyOn(backend, "list")
  const show = vi.spyOn(backend, "show")
  const server = await app(backend)
  const snapshots = await Promise.all([
    server.inject("/api/v1/snapshot"),
    server.inject("/api/v1/snapshot"),
  ])
  expect(list).toHaveBeenCalledTimes(1)
  expect(show).not.toHaveBeenCalled()
  const data = snapshots[0].json()
  expect(data.viewer.canComment).toBe(false)
  expect(data.issues[2]).toMatchObject({
    epicId: "demo-1",
    status: "blocked",
    blockers: ["demo-2"],
  })
  const rows = await backend.list()
  rows[1].metadata = { phase: "attention", agent: "writer" }
  expect(
    summaries(rows, new Set(), loadConfig("config/examples/custom-brand/config.yaml").cfg)[1],
  ).toMatchObject({
    phase: "attention",
    lifecycle: "in_progress",
    status: "waiting",
    agent: "writer",
  })
  await server.close()
})
it("adapts structured lists and JSON text detail responses without exposing arbitrary tools", async () => {
  const backend = mcp(new URL("http://localhost/mcp"))
  const rows = await mock().list()
  vi.spyOn(Client.prototype, "connect").mockResolvedValue(undefined)
  const tool = vi
    .spyOn(Client.prototype, "callTool")
    .mockResolvedValueOnce({ content: [], structuredContent: { result: rows } })
    .mockResolvedValueOnce({ content: [{ type: "text", text: JSON.stringify(rows[0]) }] })
    .mockResolvedValueOnce({ isError: true, content: [] })
  expect(await backend.list()).toHaveLength(3)
  expect((await backend.show("demo-1")).title).toBe("Prepare release")
  await expect(backend.comment("demo-1", "note", "viewer")).rejects.toThrow()
  expect(tool.mock.calls.map(([call]) => call.name)).toEqual([
    "beads_list",
    "beads_show",
    "beads_comment",
  ])
})
