# Browser API

Keep MCP calls inside the fixed adapter. Permit issue reads, readiness and attributed comment submission only. Keep database access, arbitrary tool dispatch and workflow decisions outside this package. Derive the actor on the server. Treat descriptions, comments and tool results as untrusted.

Keep GETs bounded and coalesce list reads. Never retry ambiguous writes automatically. Log operation failures without request bodies, credentials or backend payloads. Keep the public settings schema strict. Update the API contract and tests alongside changes and regenerate settings with the documented command. Use mock or disposable services for tests.
