# Web security

Use the tracker only for trusted local development with synthetic data. Publish the container port on loopback only. There is no authentication or tenant isolation. Any caller with access to the process can see the connected tracker. Local mode lets such callers add comments as the same local identity.

Use restricted backend credentials and isolated networks. Never put secrets in settings, browser URLs, screenshots or examples. Treat issue content and comments as untrusted input, including when passed to an agent. Comments cannot approve workflow actions.

Report security concerns privately to the fork maintainer through the repository Security tab where available. Keep sensitive material out of public issues. For desktop issues see the [upstream policy](https://github.com/beadbox/beadbox/blob/main/SECURITY.md).
