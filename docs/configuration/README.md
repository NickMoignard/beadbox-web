# Deployment settings

Mount a directory containing config.yaml and an assets subdirectory read-only. Keep the files outside the public repository. Set BEADBOX_CONFIG to the container path of config.yaml. If omitted the application uses built-in defaults. Unknown settings, invalid colours and missing artwork stop startup. Restart the process after editing and reload the browser.

```sh
docker run --rm -p 127.0.0.1:8080:8080 \
  -v "$PWD/config/examples/custom-brand:/etc/beadbox:ro" \
  -e BEADBOX_CONFIG=/etc/beadbox/config.yaml beadbox-web:0.1.0
```

[Minimal example](../../config/examples/minimal/config.yaml) · [Custom example](../../config/examples/custom-brand/config.yaml) · [Defaults](../../config/defaults.json) · [JSON Schema](../../config/schema.json)

Everything in the configuration is public to viewers. Keep credentials and server addresses out of it.

| Field | Meaning |
|---|---|
| version | Required integer 1 |
| application | Name, subtitle, description, logo, favicon, loading and empty artwork |
| theme | Light and dark colour overrides, defaultMode, allowModeSwitch, radius, density and sidebar |
| typography | Body, heading and mono font stacks for installed fonts |
| navigation | Per-view label, enabled, order and icon from the built-in view names. Issues remains available. |
| features | Comments, dependencies, activity and agentDashboard. Enabling comments still requires server permission. |
| terminology | Labels for issue, agent, project and epic |
| metrics and widgets | Ordered status counts and dashboard sections. Work and activity share a row. |
| statuses and priorities | Label, icon and six-digit hex colour overrides. Status colours also influence chart outlines. |
| agents | Map stable profile IDs to displayName, description, category, icon, colour or avatar |
| phases | Map external workflow phases to label, group and optional colour. Waiting and blocked groups influence display state. |
| links | Optional documentation, support and sessions URLs. The session base receives a single validated ID. |
| refreshSeconds | Poll interval from 2 to 300 |
| defaultFilters | Status, agent and project applied from the Issues navigation link |

Use flat asset names such as assets/logo.png with letters, digits, underscores or hyphens. PNG, JPG, WebP and SVG are supported up to 2 MB each. Symlinks are rejected. Only explicitly referenced files are served. Use trusted artwork. Navigation visibility controls presentation and should never be used for access control.
