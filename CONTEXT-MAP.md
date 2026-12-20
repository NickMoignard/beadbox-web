# Context Map

Start with the [shared language](CONTEXT.md).

## Contexts

- [Tracker experience](packages/client/web/CONTEXT.md) covers navigation, inspection and discussion.
- [Tracker integration](bff-api/CONTEXT.md) covers how shared work is interpreted.
- [Deployment presentation](config/CONTEXT.md) covers local vocabulary and visual identity.

## Relationships

- **Deployment presentation → Tracker experience** supplies labels, views and themes.
- **Tracker experience → Tracker integration** requests summaries, detail and discussion updates.
- **Tracker integration → External tracker** reads authoritative work and appends comments.
- **External automation → External tracker** publishes workflow state. Decisions stay with the system that requested them.

See [architecture](docs/architecture/README.md) for the runtime and [ADRs](docs/adr/) for decisions.
