# Claude Code and Codex native host

Use Node 20.11+ and an authenticated Codex CLI, Claude Code CLI with `--restricted` support, or both. Run once from the repository to register the host with all detected browsers.

```sh
node backend/install.mjs install
```

The installer checks `/Applications` and `~/Applications` on macOS and searches `PATH` on Linux. It recognizes Chrome, Chromium, Chrome for Testing, Brave, Edge, and Vivaldi, plus Dia, the Codex browser and Arc on macOS. For a single browser or a nonstandard installation, pass `--browser` with `chrome`, `chromium`, `chrome-testing`, `brave`, `edge`, `vivaldi`, `dia`, `codex`, or `arc`. All registrations share the same project permissions. Rerun after installing another browser.

Use `--claude PATH` or `--codex PATH` for custom binaries. Rerun the installer after adding a CLI. Open **Choose agent → Choose folder** and select a trusted project. The host opens the [macOS folder picker](https://developer.apple.com/documentation/appkit/nsopenpanel) or uses Zenity or [KDialog](https://develop.kde.org/docs/administration/kdialog/) on Linux. Use the folder icon beside the project list to add another project. Cancelling leaves the selection unchanged. Reinstalling preserves registered projects. Registration allows the local agent to edit files in those directories without asking about each edit.

The installer copies the host to `~/.annotatetool`, records project paths and CLI executables in `config.json`, and registers `com.annotatetool.host` in the browser's user-level NativeMessagingHosts directory. Rerun after updating the backend or moving Node. Remove a project from the config to revoke it, then reopen the toolbar.

Load `extension/` unpacked. The [manifest key](https://developer.chrome.com/docs/extensions/reference/manifest/key) fixes the development extension ID. If a previous unpacked build had another ID, remove that build and load this one. For a different distribution ID use `--extension-id ID`. Registration follows [Chrome Native Messaging](https://developer.chrome.com/docs/extensions/develop/concepts/native-messaging).

## Extension worker protocol

The toolbar client connects from an isolated top-frame content script. The worker automatically requests discovery. It forwards the browser-supplied page URL and never accepts a host executable from the page.

```js
const port = chrome.runtime.connect({ name: 'annotatetool' })
port.onMessage.addListener(event => console.log(event))
```

An `agents` event contains `id: "init"`, `agents: [{ id, version, connected, models, error? }]` and `projects`, an array of canonical paths. Keep this information in the extension. Only send after the user selects a connected agent, chooses a trusted project, and requests at least one comment or CSS change. Never accept commands from page scripts.

```js
port.postMessage({
  type: 'send',
  id: crypto.randomUUID(),
  agent: 'claude',
  project: selectedProject,
  changes: [
    { selector: 'article > h1.title', comments: ['Make this heading stand out'] },
    { selector: 'article.card', css: 'padding: 24px;', context: 'Pricing card' }
  ]
})
```

Use `agent: 'codex'` for [Codex CLI](https://developers.openai.com/codex/noninteractive/). Each batch starts a fresh session with `codex exec --sandbox workspace-write` or [Claude Code CLI](https://code.claude.com/docs/en/cli-reference). Codex can execute shell commands within its sandbox. The host queries [model/list](https://developers.openai.com/codex/app-server/) for Codex model IDs and their supported reasoning efforts. If discovery fails, Codex still offers CLI defaults. Claude uses the Opus, Sonnet and Haiku aliases. Omit `model` and `effort` to use CLI defaults. The host drops URL query strings and fragments and generates instructions for CSS-only changes. Limit the whole JSON message to 1 MiB and 100 elements. Send minimal DOM context without form data or secrets.

Events carry the request ID. Expect `started`, zero or more `progress` events with text or a tool name, then `result`, `error`, or `cancelled`. Keep pending changes on failure. A `disconnected` event signals a broken native connection. Only one batch runs per port. Use `{ type: 'cancel', id }` with the active ID or disconnect the port to stop the process. Stopping does not undo completed edits.

## Provider icons

The extension bundles the 48px PNG from the [Claude favicon](https://claude.ai/favicon.ico) and the [OpenAI favicon](https://openai.com/favicon.svg).
