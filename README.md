# ![AnnotateTool](docs/assets/banner.svg)

## Load the extension

1. Open `chrome://extensions` in Chrome 114+ and enable **Developer mode**.
2. Click **Load unpacked** and select the [`extension/`](extension/) folder.
3. Open your app, click the AnnotateTool icon, then click an element.

The picker, comments, and style editor work without an agent. No build step required.

## Send changes to your project

On macOS or Linux, install Node.js 20.11+ and sign in to Codex CLI or Claude Code. Claude Code needs `--restricted` support.

From the repository root, register the local bridge between the browser and your CLI.

```sh
node backend/install.mjs install
```

Open **Choose agent**, select your CLI, then use **Choose folder** to pick your app’s source directory. Click **Send to agent** to send all pending comments and CSS changes together, grouped by element.

> [!IMPORTANT]
> Choose a project you trust. The agent can edit files there without asking about each change. Review the diff after it finishes.

[Browser setup and custom CLI paths](docs/backend.md) · [Architecture diagrams](docs/uml.md)
