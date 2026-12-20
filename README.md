# Beadbox Web

A browser interface for [Beads](https://github.com/gastownhall/beads), built from [Beadbox](https://github.com/beadbox/beadbox). Browse shared issues, trace dependencies, inspect timelines and discuss work without installing a desktop shell. The browser and its API ship as one container.

![Overview with synthetic issues](docs/overview.png)

## Try it

Install Bun 1.5, Node.js 22.22 or newer, and Make. From the repository root run

```sh
bun install --frozen-lockfile --ignore-scripts
make dev
```

Open the URL printed by Vite. The standalone demo stores synthetic changes in this browser. Open two tabs to see updates propagate. For the full application with an in-memory backend use `make dev-full`. The two demo modes have separate data.

## Run the container

```sh
make image
docker run --rm -p 127.0.0.1:8080:8080 beadbox-web:0.1.0
```

Open [the tracker](http://127.0.0.1:8080). This example is read-only and uses volatile sample data. Set `BEADS_MCP_URL` to a compatible Streamable HTTP server for persistent work. The image has no database driver, desktop runtime or native Beads dependency.

**Use only on a trusted local machine.** The service accepts loopback browser hosts. There is no employee sign-in or project-level access control. Local comment mode uses one shared identity. Do not expose this pilot directly to an untrusted network.

## Customise a deployment

```sh
docker compose -f docker/compose.example.yaml up
```

The example mounts a read-only configuration and artwork directory. Restart after changing it. Production branding and credentials belong outside this checkout.

- [Configuration guide](docs/configuration/README.md) and [schema](config/schema.json)
- [Backend compatibility](docs/integration/README.md) and [browser API](contracts/openapi.yaml)
- [Development and testing](docs/development/README.md)
- [Architecture](docs/architecture/README.md), [context map](CONTEXT-MAP.md) and [decisions](docs/adr/)
- [MIT licence](LICENSE) and [third-party notices](THIRD-PARTY-NOTICES.md)

Upstream desktop sources remain available for comparison. Use the web commands above for this distribution.
