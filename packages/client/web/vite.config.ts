import { fileURLToPath } from "node:url"
import tailwind from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  cacheDir:
    "../node_modules/.vite-" +
    (process.env.VITE_FACTORY_API ? "api" : process.env.VITE_LOAD_TEST ? "load" : "fixture"),
  server: { proxy: { "/api": "http://127.0.0.1:8080", "/branding": "http://127.0.0.1:8080" } },
  resolve: { alias: { "@": fileURLToPath(new URL("../src", import.meta.url)) } },
  plugins: [
    react(),
    tailwind(),
    {
      name: "web-only",
      generateBundle(_, bundle) {
        for (const chunk of Object.values(bundle))
          if (chunk.type === "chunk") {
            for (const id of Object.keys(chunk.modules))
              if (
                /@tauri-apps|tauri-plugin|kkrpc|posthog|sidecar-transport|test-transport|packages\/server\//.test(
                  id,
                )
              )
                this.error("Desktop dependency: " + id)
          }
      },
    },
  ],
})
