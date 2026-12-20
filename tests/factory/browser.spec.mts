import { test, expect } from "@playwright/test"
import { seed } from "../../packages/client/web/fixtures.ts"
import defaults from "../../config/defaults.json" with { type: "json" }
test.beforeEach(async ({ page }) => {
  await page.route("**/api/config", (r) => r.fulfill({ json: defaults }))
  await page.route("**/api/issues/CF-101", (r) => r.fulfill({ json: seed().issues[0] }))
})

test("browser navigation, comments and simulated changes", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible()
  expect(await page.evaluate(() => "__TAURI__" in window || "__beadboxTestBridge" in window)).toBe(
    false,
  )
  await page.getByText("Simulate update", { exact: false }).click()
  await expect(page.getByText("completed", { exact: false }).first()).toBeVisible()
  await page.getByRole("link", { name: "Issues" }).click()
  await page.getByLabel("status").selectOption("closed")
  await page.getByText("Unify event streams").click()
  await expect(page).toHaveURL(/issue=CF-101/)
  await page.reload()
  const drawer = page.getByRole("dialog")
  await expect(drawer).toContainText("Unify event streams")
  await drawer
    .getByRole("textbox")
    .fill(
      "Please check **timeouts** ![remote](https://example.invalid/test) <script>throw 1</script>",
    )
  await drawer.getByText("Post comment").click()
  await expect(drawer.getByText("timeouts", { exact: true })).toBeVisible()
  await expect(drawer.locator("img,script")).toHaveCount(0)
  await page.keyboard.press("Escape")
  await expect(drawer).toHaveCount(0)
  await page.goBack()
  await expect(drawer).toBeVisible()
})
test("original hierarchy and chart", async ({ page }) => {
  await page.goto("/?view=epics")
  await page.getByText("Unify event streams").first().click()
  await expect(page.getByRole("dialog")).toBeVisible()
  await page.keyboard.press("Escape")
  await page.getByRole("link", { name: "Timeline" }).click()
  await expect(page.getByTestId("gantt-frame")).toBeVisible()
  await expect(page.getByText("Unify event streams").first()).toBeVisible()
})
test("narrow viewport, search and dependencies", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")
  await page.getByLabel("Search issues").fill("CF-102")
  await page.keyboard.press("Enter")
  await expect(page.locator("button.row")).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.locator("button.row").click()
  await page.getByText("Blocked by CF-105").click()
  await expect(page.getByRole("dialog")).toContainText("Add retry policy")
})
test("HTTP permissions, attribution boundary, polling, denial", async ({ page }) => {
  const data = seed()
  data.viewer.canComment = false
  let status = 200,
    body
  await page.route("**/api/snapshot", (r) => r.fulfill({ json: data, status }))
  await page.route("**/api/issues/CF-101/comments", (r) => {
    body = r.request().postDataJSON()
    return r.fulfill({ status: 204 })
  })
  await page.goto("http://[::1]:4282/?issue=CF-101")
  await expect(page.getByText("View only")).toBeVisible({ timeout: 15000 })
  await expect(page.getByText("Post comment")).toHaveCount(0)
  data.viewer.canComment = true
  await page.getByLabel("Comment", { exact: true }).fill("hello", { timeout: 9000 })
  await page.getByText("Post comment").click()
  await expect.poll(() => body).toEqual({ content: "hello" })
  status = 403
  await expect(page.getByText("Access denied.", { exact: false })).toBeVisible({
    timeout: 9000,
  })
  await expect(page.getByRole("dialog")).toHaveCount(0)
})
test("10k issues with bounded DOM", async ({ page, browserName }) => {
  const start = Date.now()
  await page.goto("http://[::1]:4283/?view=issues")
  await expect(page.getByText("10000 issues")).toBeVisible({ timeout: 15000 })
  await expect(page.locator("button.row")).toHaveCount(50)
  console.log("10k list ready (ms)", Date.now() - start)
  await page.getByLabel("Search issues").fill("CF-10100")
  await page.keyboard.press("Enter")
  await expect(page.locator("button.row")).toHaveCount(1)
})

test("recovers from an unavailable or malformed API", async ({ page }) => {
  const snapshot = seed()
  let state = 0
  await page.route("**/api/snapshot", (route) =>
    route.fulfill(
      state === 0
        ? { status: 503 }
        : state === 1
          ? { json: { viewer: { canComment: "false" } } }
          : { json: snapshot },
    ),
  )
  await page.goto("http://[::1]:4282/")
  await expect(page.getByText("Could not reach the tracker.", { exact: false })).toBeVisible({
    timeout: 15000,
  })
  state = 1
  await page.getByText("Retry").click()
  await expect(page.getByText("Tracker unavailable.", { exact: false })).toBeVisible()
  state = 2
  await page.getByText("Retry").click()
  await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible()
})

test("demo updates propagate to another tab", async ({ context, page }) => {
  await page.goto("/?view=activity")
  const other = await context.newPage()
  await other.goto("/")
  await other.getByText("Simulate update", { exact: false }).click()
  await expect(page.locator(".feed button").first()).toContainText("completed CF-101")
})

test("deployment config changes navigation, theme and profile labels", async ({ page }) => {
  await page.route("**/api/config", (r) =>
    r.fulfill({
      json: {
        ...defaults,
        application: { ...defaults.application, name: "Harbor" },
        navigation: { timeline: { enabled: false }, overview: { label: "Harbor overview" } },
        features: { ...defaults.features, agentDashboard: true },
        agents: { Orion: { displayName: "Writer" } },
        theme: { ...defaults.theme, defaultMode: "dark", light: { primary: "#005533" } },
      },
    }),
  )
  await page.route("**/api/snapshot", (r) => r.fulfill({ json: seed() }))
  await page.goto("http://[::1]:4282/")
  await expect(page.getByRole("heading", { name: "Harbor overview" })).toBeVisible()
  await expect(page).toHaveTitle(/Harbor/)
  await expect(page.getByRole("link", { name: "Timeline" })).toHaveCount(0)
  await expect(page.locator("html")).toHaveClass(/dark/)
  await page.getByLabel("Switch colour mode").click()
  await expect
    .poll(() =>
      page.evaluate(() =>
        getComputedStyle(document.documentElement).getPropertyValue("--brand").trim(),
      ),
    )
    .toBe("#005533")
  await page.getByRole("link", { name: "Agents" }).click()
  await expect(page.getByText("Writer")).toBeVisible()
})
