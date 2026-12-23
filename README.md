# ![AnnotateTool](docs/assets/banner.svg)

A Chromium extension for pinning comments to page elements, previewing CSS changes, and sending both to Codex or Claude Code.

## Load the extension

1. Open `chrome://extensions` in Chrome 114+ and enable **Developer mode**.
2. Click **Load unpacked** and select the [`extension/`](extension/) folder.
3. Open your app, click the AnnotateTool icon, then click an element.

The picker, comments, and style editor work without an agent. No build step required.

## Try it on a checkout button

| What you want to do | How |
| --- | --- |
| Leave a note | Type “Full width on mobile” and press <kbd>Enter</kbd>. |
| Preview the change | Open **Edit styles → CSS** and enter `width: 100%;`. |
| Adjust the spacing | Switch to **Design** and change the padding. |
| Review your notes | Click the comment count in the toolbar. |

The preview only affects the current page. For a mobile-only change, send the note alone. An agent treats any CSS you include as an explicit request to apply it.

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
