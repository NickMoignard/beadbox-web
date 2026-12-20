import { defineConfig } from "@playwright/test"

const baseURL = "http://[::1]:4281"
export default defineConfig({
  testDir: "../../../tests/factory",
  outputDir: "../../../test-results/factory",
  workers: 3,
  projects: ["chromium", "firefox", "webkit"].map((browserName) => ({
    name: browserName,
    use: { browserName: browserName as "chromium" | "firefox" | "webkit" },
  })),
  use: { baseURL },
  webServer: [
    {
      command:
        "../node_modules/.bin/vite preview --config vite.config.ts --host ::1 --port 4281 --strictPort",
      url: baseURL,
    },
    {
      command:
        "VITE_FACTORY_API=/api ../node_modules/.bin/vite --config vite.config.ts --host ::1 --port 4282 --strictPort",
      url: "http://[::1]:4282",
    },
    {
      command:
        "VITE_LOAD_TEST=1 ../node_modules/.bin/vite --config vite.config.ts --host ::1 --port 4283 --strictPort",
      url: "http://[::1]:4283",
    },
  ],
})
