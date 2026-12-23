# AnnotateTool diagrams

## Current design

### Architecture

```mermaid
flowchart TB
    subgraph Extension["Chromium extension"]
        Picker[Element picker] --> Context[Context collector]
        Design[Design editor] --> Diff[Shared CSS changeset]
        CSS[CSS editor] --> Diff
        Diff --> Context
        Chat[Mini-chat] --> Context
        Context --> Worker[Extension service worker]
        Toolbar[Agent selector and optional project picker] <--> Worker
    end
    subgraph Host["On-demand native host"]
        Bridge[Native messaging bridge] --> Discovery[Agent discovery]
        Bridge --> Resolver[Workspace and source resolution]
        Bridge --> Sessions[One session per edit]
    end
    Worker <-->|Chrome Native Messaging| Bridge
    Sessions --> Claude[Claude Code]
    Sessions --> Codex[Codex]
    Sessions --> Cursor[Cursor]
    Claude & Codex & Cursor --> Files[(Project files)]
    Files -->|HMR when available| Page[Inspected page]
    Picker --> Page
    Diff -->|Temporary preview| Page
```

### Installation and host lifecycle

```mermaid
sequenceDiagram
    actor Dev as Developer
    participant Ext as Extension
    participant Chrome as Chromium
    participant Host as Native host
    participant Agent as Local agent
    Dev->>Host: npx annotatetool install (once)
    Host->>Host: Register native messaging host
    Dev->>Ext: Open agent selector or send edit
    Ext->>Chrome: connectNative
    Chrome->>Host: Launch registered host
    Host-->>Ext: Available agents
    Ext->>Host: Send edit to selected agent
    Host->>Agent: Start dedicated session
    Agent-->>Host: Stream progress
    Host-->>Ext: Update mini-chat
    Ext->>Chrome: Disconnect when idle
    Chrome->>Host: End host process
```

### Edit and follow-up

```mermaid
sequenceDiagram
    actor Dev as Developer
    participant Ext as Extension
    participant Host as Native host
    participant Agent as Selected agent
    participant Repo as Project
    opt Developer already knows the project
        Dev->>Ext: Select project folder in toolbar
    end
    Dev->>Ext: Pick element and annotate or edit CSS
    Ext->>Ext: Preview changes
    Dev->>Ext: Choose agent and send
    Ext->>Host: Page URL, DOM context, CSS diff, prompt and optional folder
    Host->>Agent: Start a new edit with available source hints
    Agent->>Agent: Identify source using available context
    alt Source unresolved or ambiguous
        Agent-->>Host: Request project context
        Host-->>Ext: Keep edit pending
        Dev->>Ext: Select or change project folder
        Ext->>Host: Supply workspace for pending edit
        Host->>Agent: Continue edit with updated workspace
        Agent->>Repo: Locate source within project
    end
    opt Target verified in intended workspace
        Agent->>Repo: Apply source changes
        Agent-->>Host: Report changes
        Host-->>Ext: Update mini-chat
        Ext->>Ext: Clear temporary overrides
        Repo-->>Ext: Refresh via HMR when available
    end
    Dev->>Ext: Follow up in same edit or finish
```

### Source resolution

```mermaid
flowchart TD
    A[Selected DOM element] --> B[Collect page URL and element context]
    B --> C[DOM hierarchy, classes and attributes]
    B --> D[Accessible matching CSS rules]
    B --> E[Computed styles, CSS diff and prompt]
    D --> F{Source maps available?}
    F -->|Yes| G[Original source references]
    F -->|No| H[Generated CSS references]
    C & E & G & H --> I[Agent context]
    I --> J[Resolve against available project context]
    J --> K{Verified source in intended project?}
    K -->|Yes| L[Edit component, stylesheet, utility classes or design tokens]
    K -->|No| M[Request folder or clarification]
    M -->|Continue pending edit| J
```

### Optional project selection

```mermaid
flowchart TD
    A[Toolbar] -->|Optional| B[Select or switch project folder]
    A -->|Send without picking| C[Try available source hints]
    B --> D[Resolve within selected project]
    C --> E{Source and workspace resolved?}
    D --> E
    E -->|Yes| F[Continue edit]
    E -->|No| G[Pause and ask for folder or clarification]
    G --> B
```

A virtual path such as `webpack:///src/App.vue` is a search hint. Page-provided paths alone do not authorize filesystem access. How each agent adapter preserves a pending edit across workspace changes remains open.

## Earlier proposals — superseded

### Manually started CLI and WebSocket bridge

```mermaid
flowchart TB
    subgraph Browser["Chromium extension"]
        A[Element picker] & B[Design editor] & C[CSS editor] & D[Mini-chat] --> F[Context collector]
        E[Agent selector]
    end
    subgraph CLI["npx annotatetool"]
        G[WebSocket bridge] --> H[Workspace resolver]
        I[Agent discovery]
        G --> J[Session manager]
    end
    F <-->|WebSocket| G
    I -->|Available agents| E
    E --> G
    J --> K[Claude Code] & L[Codex] & M[Cursor]
    K & L & M --> N[(Project files)]
    N -->|HMR| Browser
```

### CLI user journey

```mermaid
sequenceDiagram
    actor User
    participant Ext as Extension
    participant CLI as AnnotateTool CLI
    participant Agent
    participant Repo as Project
    User->>Ext: Select element, edit CSS or annotate
    Ext->>Ext: Preview changes
    User->>Ext: Send to Agent
    alt CLI not running
        Ext-->>User: Run npx annotatetool
        User->>CLI: Start from project directory
    end
    CLI-->>Ext: Workspace and available agents
    User->>Ext: Confirm workspace and agent
    Ext->>CLI: URL, element context, CSS diff and prompt
    CLI->>Agent: Create dedicated session
    Agent->>Repo: Locate and edit source files
    Agent-->>CLI: Stream progress
    CLI-->>Ext: Update mini-chat
    Ext->>Ext: Remove preview overrides
    Repo-->>Ext: HMR refresh
    User->>Ext: Follow up or finish
```

### Mandatory first-use pairing

```mermaid
flowchart LR
    A[Send to Agent] --> B{Known project?}
    B -->|Yes| C[Start agent in project directory]
    B -->|No| D[Select project folder]
    D --> E[Remember mapping]
    E --> C
```
