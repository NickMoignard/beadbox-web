# Web architecture

The client starts at packages/client/web/index.html. TanStack Router keeps view, filters, page and issue selection in the URL. The standalone preview uses browser-local synthetic data. The container uses the same-origin API.

The Fastify service loads a validated public settings object and individually approved assets before listening. It serves static files from a separate directory. It uses the MCP SDK to open bounded, stateless Streamable HTTP calls to a configured service. Browser requests cannot supply endpoints, authors or tool names.

The client polls a summary every five seconds by default. Concurrent reads share a two-second cache. Issue detail and comments load for the selected issue. A successful comment clears the summary cache and refreshes the browser queries. Activity is derived from update times, so it does not identify who performed the change. The list mounts at most 50 issues at a time. Benchmark full snapshots and Gantt rendering separately before scaling.

The original desktop startup health check expects a Tauri sidecar. The web root replaces that startup sequence, native registry, filesystem credentials and deep links. The build rejects native transports, the test bridge and telemetry modules. Desktop updates and native release workflows do not belong to this distribution.
