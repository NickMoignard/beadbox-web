import Fastify from "fastify"
import serve from "@fastify/static"
import { resolve } from "node:path"
import { z } from "zod"
import { loadConfig } from "./config.js"
import { type Backend, summaries } from "./beads.js"

export async function app(backend: Backend, config = loadConfig(), local = false, root?: string) {
  const { cfg, assets } = config
  const server = Fastify({ bodyLimit: 20000, logger: false })
  const viewer = { name: "Local viewer", canComment: local && cfg.features.comments }
  server.addHook("onRequest", async (req, reply) => {
    reply
      .header("Cache-Control", "no-store")
      .header("X-Content-Type-Options", "nosniff")
      .header("Referrer-Policy", "no-referrer")
      .header(
        "Content-Security-Policy",
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'",
      )
    const host = req.headers.host
    if (!host || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host))
      return reply.code(403).send()
    if (
      req.method === "POST" &&
      (req.headers.origin !== "http://" + host ||
        req.headers["content-type"]?.split(";")[0] !== "application/json")
    )
      return reply.code(403).send()
  })
  server.setErrorHandler((error: Error & { statusCode?: number }, req, reply) => {
    const code =
      error.statusCode && [400, 413, 415].includes(error.statusCode) ? error.statusCode : 502
    if (code === 502) console.warn("Tracker backend unavailable", req.routeOptions.url, error.name)
    return reply
      .code(code)
      .send({ error: code === 502 ? "Backend unavailable" : "Invalid request" })
  })
  if (root)
    await server.register(serve, { root: resolve(root), wildcard: false, cacheControl: false })
  for (const [name, bytes] of assets) {
    server.get("/branding/" + name, async (_, reply) => {
      const mime = name.endsWith(".svg")
        ? "image/svg+xml"
        : name.endsWith(".jpg")
          ? "image/jpeg"
          : "image/" + name.split(".").pop()
      return reply
        .header("Content-Security-Policy", "default-src 'none'; sandbox")
        .type(mime)
        .send(bytes)
    })
  }
  async function snapshot() {
    const [rows, ready] = await Promise.all([backend.list(), backend.ready()])
    const issues = summaries(rows, new Set(ready), cfg)
    const activity = [...issues]
      .sort((a, b) => Date.parse(b.updated) - Date.parse(a.updated))
      .slice(0, 50)
      .map(({ id, updated }) => ({
        actor: "Tracker",
        action: "recorded an update to",
        id,
        at: updated,
      }))
    return { issues, activity, viewer }
  }
  let cache: Promise<Awaited<ReturnType<typeof snapshot>>> | undefined
  let expiry = 0
  function read() {
    if (!cache || Date.now() >= expiry) {
      expiry = Date.now() + 2000
      const request = snapshot()
      cache = request
      request.catch(() => {
        if (cache === request) cache = undefined
      })
    }
    return cache
  }
  server.get("/healthz", async () => ({ ok: true }))
  server.get("/readyz", async () => {
    await read()
    return { ready: true }
  })
  server.get("/api/v1/config", async () => cfg)
  server.get("/api/v1/me", async () => viewer)
  server.get("/api/v1/snapshot", read)
  const path = "/api/v1/issues/:id"
  const valid = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/)
  for (const suffix of ["", "/comments"]) {
    server.get<{ Params: { id: string } }>(path + suffix, async (req, reply) => {
      const id = req.params.id
      if (!valid.safeParse(id).success) return reply.code(400).send()
      const item = (await read()).issues.find((x) => x.id === id)
      if (!item) return reply.code(404).send()
      const info = await backend.show(id)
      if (info.id !== id) throw Error("Issue mismatch")
      const comments = (info.comments ?? []).map((c) => ({
        author: c.author,
        content: c.text,
        at: c.created_at,
      }))
      return suffix
        ? comments
        : {
            ...item,
            description: info.description ?? "",
            acceptance: info.acceptance_criteria,
            comments,
          }
    })
  }
  server.post<{ Params: { id: string } }>(path + "/comments", async (req, reply) => {
    if (!viewer.canComment) return reply.code(403).send()
    const id = req.params.id
    const body = z.strictObject({ content: z.string().trim().min(1).max(4000) }).safeParse(req.body)
    if (!valid.safeParse(id).success || !body.success) return reply.code(400).send()
    if (!(await read()).issues.some((x) => x.id === id)) return reply.code(404).send()
    await backend.comment(id, body.data.content, viewer.name)
    cache = undefined
    return reply.code(204).send()
  })
  return server
}
