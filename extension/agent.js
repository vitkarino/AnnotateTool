globalThis.createAgent = (root, comments, editor, selector, stopPicking) => {
  const get = query => root.querySelector(query)
  const picker = get('.model')
  const send = get('.send')
  const preferences = globalThis.annotatePreferences ??= {}
  const names = { claude: 'Claude Code', codex: 'Codex' }
  const logo = id => chrome.runtime.getURL(id === 'claude' ? 'claude.png' : 'openai.svg')
  let port, batch, providers = [], selected, folderTimer, choosing = false

  get('.bar').insertAdjacentHTML('beforeend', `
    <section class="agent-menu" aria-label="Agent settings" hidden>
      <header>Agent
        <button class="refresh" aria-label="Refresh" title="Refresh">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M 20 4 v 6 h -6 M 20 10 A 8 8 0 1 0 19 16"/></svg>
          <span hidden>Cancel</span>
        </button>
      </header>
      <p class="connection" role="status"></p>
      <div class="providers" role="group" aria-label="Agent"></div>
      <div class="project-row">Project
        <div>
          <select class="project" aria-label="Project"></select>
          <button class="choose-folder" aria-label="Choose folder" title="Choose folder">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 13.5h6M12 10.5v6"/></svg>
            <span>Choose folder</span>
          </button>
        </div>
      </div>
      <p class="folder-error" role="alert" hidden></p>
      <label>Model<select class="agent-model"></select></label>
      <label>Effort<select class="effort"></select></label>
      <button class="finish">Done</button>
    </section>
    <section class="agent-result" hidden>
      <header>
        <img class="provider-logo" alt="">
        <b></b><span class="reasoning"></span>
        <button aria-label="Close response" title="Close response">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M 6 6 L 18 18 M 6 18 L 18 6"/></svg>
          <span hidden>Cancel</span>
        </button>
      </header>
      <div class="answer" role="status"></div>
    </section>
  `)
  const style = document.createElement('style')
  style.textContent = `
    .bar .model { display: flex; cursor: pointer; padding: 0 5px; margin-right: 10px }
    .model:hover, .model[aria-expanded=true] { background: #343438 }
    .model[aria-expanded=true] .chevron { transform: rotate(180deg) }
    .model .chevron { transition: transform 180ms }
    .bar .send { cursor: pointer }
    .send:disabled { opacity: .42; cursor: default }
    .send:disabled svg { transform: none }
    .agent-menu, .agent-result {
      position: absolute; bottom: calc(100% + 8px); right: 0; width: min(100%, 338px);
      background: #1d1d1f; border: 1px solid #ffffff1c; border-radius: 14px; padding: 14px;
      box-shadow: 0 8px 26px #0003; font: 13px/1.4 system-ui; color-scheme: dark;
      max-height: calc(100dvh - 104px); overflow: auto; animation: reveal 180ms ease-out;
    }
    .agent-menu header, .agent-menu label, .project-row, .agent-result header {
      display: flex; align-items: center; justify-content: space-between; gap: 10px
    }
    .agent-menu header { font-weight: 600 }
    .agent-menu button, .agent-result button { width: auto; height: 28px; padding: 0 9px; font-size: 12px; background: #313134 }
    .providers { display: flex; gap: 6px }
    .providers button { flex: 1; height: 34px; gap: 6px; color: white; border: 1px solid transparent }
    .providers button:hover:enabled { background: #404045 }
    .providers button[aria-pressed=true] { background: #24365c; border-color: #497dff }
    .providers button:disabled { opacity: .55; cursor: default }
    .agent-menu .finish { margin: 12px 0 0 auto; background: #326bff; color: white }
    .agent-menu label, .project-row { color: #babac0; margin-top: 9px }
    .agent-menu select { width: 72%; min-width: 0; background: #2f2f32; color: white; font: inherit; border: 1px solid #444449; border-radius: 7px; padding: 6px; text-overflow: ellipsis }
    .agent-menu select:disabled { opacity: .55 }
    .agent-menu p { margin: 7px 0 12px; font-size: 12px; color: #b0b8cd; overflow-wrap: anywhere }
    .project-row div { display: flex; width: 72%; gap: 6px; min-width: 0 }
    .project-row select { flex: 1 }
    .project-row .choose-folder { height: 32px; gap: 6px; border-radius: 7px; color: white }
    .project[hidden] + .choose-folder { flex: 1 }
    .choose-folder:hover:enabled { background: #424246 }
    .choose-folder:disabled { opacity: .55; cursor: default }
    .agent-menu .folder-error { color: #ffb6a6; margin-bottom: 0 }
    .agent-menu .refresh, .agent-result button { min-width: 28px; padding: 0 6px; background: transparent }
    .agent-menu .refresh:hover, .agent-result button:hover { background: #353539 }
    .refresh svg { transition: transform 300ms }
    .refresh:hover svg { transform: rotate(45deg) }
    .refresh[aria-busy=true] svg { animation: spin .8s linear infinite }
    @keyframes spin { to { transform: rotate(360deg) } }
    .agent-result { width: min(100%, 440px); padding: 0 }
    .agent-result header { gap: 8px; padding: 8px 10px 8px 15px; border-bottom: 1px solid #ffffff18 }
    .agent-result header b { font-weight: 550; white-space: nowrap; overflow: hidden; text-overflow: ellipsis }
    .reasoning { color: #aaaab2; padding-left: 8px; border-left: 1px solid #ffffff35; font-size: 12px; white-space: nowrap }
    .agent-result button { margin-left: auto }
    .answer { padding: 13px 16px 16px; overflow-wrap: anywhere; max-height: 36vh; overflow: auto; overscroll-behavior: contain; line-height: 1.6; color: #e4e4e8; user-select: text }
    .answer > * { margin: 0 }
    .answer > * + * { margin-top: .85em }
    .answer strong, .answer :is(h1,h2,h3,h4,h5,h6) { font-weight: 650; color: white }
    .answer :is(h1,h2,h3,h4,h5,h6) { font-size: 1.1em }
    .answer :is(ul,ol) { padding-left: 1.5em }
    .answer li + li { margin-top: .3em }
    .answer code { font: .93em/1.5 ui-monospace, monospace; background: #ffffff12; padding: 2px 4px; border-radius: 4px }
    .answer pre { padding: 10px; background: #131315; border-radius: 8px; overflow: auto }
    .answer pre code { padding: 0; background: transparent }
    .answer a { color: #94b8ff }
    .answer blockquote { border-left: 2px solid #62636b; color: #c2c2ca; padding-left: 10px }
    .answer hr { border: 0; border-top: 1px solid #ffffff24 }
    .answer table { border-collapse: collapse }
    .answer :is(td,th) { border: 1px solid #ffffff24; padding: 4px 8px; text-align: left }
    @media(max-width: 480px) { .bar .model { margin-right: 4px } }
  `
  root.append(style)
  const md = globalThis.markdownit({ html: false })
  md.validateLink = href => /^https?:\/\//i.test(href)
  md.renderer.rules.image = (tokens, index) => md.utils.escapeHtml(tokens[index].content)
  const menu = get('.agent-menu')
  const result = get('.agent-result')
  const choices = get('.providers')
  const project = get('.project')
  const folder = get('.choose-folder')
  const folderError = get('.folder-error')
  const model = get('.agent-model')
  const effort = get('.effort')
  const connection = get('.connection')
  const refresh = get('.refresh')
  const fields = { project, model, effort }
  const name = () => names[selected?.id] || 'Choose agent'

  function options(field, items, value) {
    field.replaceChildren(new Option('Default', ''), ...items)
    field.value = value || ''
    if (field.selectedIndex < 0) field.selectedIndex = 0
  }

  function setEffort(value) {
    const current = selected?.models.find(item => model.value ? item.id === model.value : item.default)
    const levels = current?.efforts ?? selected?.efforts ?? []
    options(effort, levels.map(level => new Option(level, level)), value)
  }

  function select(provider, saved = {}) {
    selected = provider
    const icon = get('.model img')
    icon.hidden = !selected
    if (selected) icon.src = logo(selected.id)
    options(model, (selected?.models ?? []).map(item => new Option(item.label, item.id)), saved.model)
    setEffort(saved.effort)
    update()
  }

  function remember() {
    Object.assign(preferences, { agent: selected?.id, project: project.value, model: model.value, effort: effort.value })
  }

  function setProjects(paths, current) {
    project.replaceChildren(new Option('Choose project', ''), ...paths.map(path => new Option(path, path)))
    if (paths.includes(current)) project.value = current
    project.hidden = !paths.length
    folder.querySelector('span').hidden = !project.hidden
  }

  function update() {
    const ready = selected && project.value
    const pending = comments.pending.length || editor.pending.size
    send.disabled = choosing || !!batch || !ready || !pending
    send.title = batch ? name() + ' is working' : !ready ? 'Choose an agent and project' :
      !pending ? 'Add a comment or edit styles' : 'Send to ' + name() + ' in ' + project.value
    picker.title = selected ? name() + ' · ' + (project.value || 'Choose project') : connection.textContent
    get('.model b').textContent = model.value ? model.selectedOptions[0].text : name()
    get('.model span').hidden = !selected || !effort.value
    get('.model span').textContent = effort.value
    for (const field of Object.values(fields)) field.disabled = choosing || (field !== project && !selected) || !!batch || field.options.length < 2
    for (const button of choices.children) {
      button.disabled = !!batch || !providers.some(item => item.id === button.value && item.connected)
      button.setAttribute('aria-pressed', String(button.value === selected?.id))
    }
    folder.disabled = choosing || !!batch || !providers.length
    folder.querySelector('span').textContent = choosing ? 'Choosing…' : 'Choose folder'
    project.title = project.value
    refresh.disabled = !!batch
    toggleCancel(refresh, choosing, 'Refresh')
  }

  function hide() {
    menu.hidden = result.hidden = true
    picker.setAttribute('aria-expanded', 'false')
  }

  function toggleCancel(button, active, label) {
    button.querySelector('svg').toggleAttribute('hidden', active)
    button.querySelector('span').hidden = !active
    button.title = active ? 'Cancel' : label
    button.setAttribute('aria-label', button.title)
  }

  function showStatus(text, markdown = false) {
    hide()
    result.hidden = false
    const answer = get('.answer')
    if (markdown) {
      answer.innerHTML = md.render(text)
      for (const link of answer.querySelectorAll('a')) {
        link.target = '_blank'
        link.rel = 'noopener noreferrer'
      }
    } else answer.textContent = text
    answer.scrollTop = 0
    toggleCancel(get('.agent-result button'), !!batch, 'Close response')
  }

  function offline(message) {
    providers = []
    choices.replaceChildren()
    clearTimeout(folderTimer)
    choosing = false
    folderError.hidden = true
    setProjects([])
    refresh.setAttribute('aria-busy', String(message === 'Connecting…'))
    connection.textContent = message
    if (batch) {
      batch = null
      showStatus(message + ' Changes kept.')
    }
    select()
  }

  function receive(event) {
    if (event.type === 'disconnected') {
      port = null
      offline(event.message + ' Check the host installation, then refresh.')
      return
    }
    if (event.id === 'folder') {
      clearTimeout(folderTimer)
      if (event.type === 'choosing') return
      choosing = false
      if (event.type === 'project') {
        setProjects(event.projects, event.project)
        preferences.project = event.project
      } else if (event.type === 'error') {
        folderError.textContent = event.message
        folderError.hidden = false
      }
      update()
      return
    }
    if (event.id === 'init') {
      if (event.type === 'error') return offline(event.message)
      refresh.setAttribute('aria-busy', 'false')
      providers = event.agents.filter(item => Object.hasOwn(names, item.id))
      choices.replaceChildren(...providers.map(item => {
        const button = document.createElement('button')
        button.value = item.id
        button.title = item.error || names[item.id] + ' ' + item.version
        const icon = document.createElement('img')
        icon.className = 'provider-logo'
        icon.src = logo(item.id)
        icon.alt = ''
        button.append(icon, names[item.id])
        button.onclick = () => {
          if (item === selected) return
          select(item)
          remember()
        }
        return button
      }))
      setProjects(event.projects, preferences.project)
      const status = providers.map(item => item.error || (item.connected ? names[item.id] + ' connected.' : names[item.id] + ' offline.'))
      connection.textContent = status.join(' ')
      select(providers.find(item => item.connected && item.id === preferences.agent), preferences)
      return
    }
    if (!batch || event.id !== batch.id) return
    if (event.model) get('.agent-result b').textContent = event.model
    if (event.effort) get('.reasoning').textContent = event.effort
    if (event.type === 'started') return showStatus('Working…')
    if (event.type === 'progress') return showStatus(event.tool ? name() + ' · ' + event.tool : event.text, !event.tool)
    const sent = batch
    batch = null
    if (event.type === 'result') {
      editor.clear(sent.styles)
      comments.clear(sent.notes)
      showStatus(event.text || name() + ' finished.', true)
    } else showStatus(event.message || 'Cancelled. Pending changes kept.')
    update()
  }

  function connect() {
    port?.disconnect()
    offline('Connecting…')
    try {
      const channel = chrome.runtime.connect({ name: 'annotatetool' })
      port = channel
      channel.onMessage.addListener(event => { if (channel === port) receive(event) })
      channel.onDisconnect.addListener(() => {
        const message = chrome.runtime.lastError?.message
        if (channel !== port) return
        port = null
        offline(message || 'Host disconnected. Refresh to retry.')
      })
    } catch {
      offline('Reload the extension and this page to reconnect.')
    }
  }

  function collect() {
    const notes = comments.pending.map(item => ({ item, text: item.text }))
    const styles = Array.from(editor.pending, ([element, edit]) => ({ element, css: edit.draft.cssText }))
    const elements = new Map()
    function entry(element, hint) {
      if (!elements.has(element)) {
        const path = []
        for (let node = element; node && path.length < 6; node = node.parentElement) {
          let index = 1
          for (let sibling = node.previousElementSibling; sibling; sibling = sibling.previousElementSibling) index++
          path.unshift(node.localName + ':nth-child(' + index + ')')
        }
        elements.set(element, { selector: hint, context: path.join(' > '), comments: [] })
      }
      return elements.get(element)
    }
    for (const { item, text } of notes) entry(item.element, item.selector).comments.push(text)
    for (const { element, css } of styles) entry(element, selector(element)).css = css
    return { id: crypto.getRandomValues(new Uint32Array(4)).join("-"), changes: [...elements.values()], notes, styles }
  }

  for (const field of Object.values(fields)) {
    field.onchange = () => {
      if (field === model) setEffort(effort.value)
      remember()
      update()
    }
  }
  picker.onclick = () => {
    if (!menu.hidden) return hide()
    if (batch) return showStatus(name() + ' is working…')
    stopPicking()
    comments.close()
    editor.close()
    menu.hidden = false
    result.hidden = true
    picker.setAttribute('aria-expanded', 'true')
  }
  menu.onkeydown = event => event.stopPropagation()
  folder.onclick = event => {
    if (!event.isTrusted || folder.disabled || !port) return
    choosing = true
    folderError.hidden = true
    update()
    try {
      port.postMessage({ type: 'chooseProject', id: 'folder' })
      folderTimer = setTimeout(() => {
        choosing = false
        folderError.textContent = 'No response. Reload AnnotateTool in Extensions, then reload this page.'
        folderError.hidden = false
        update()
      }, 5000)
    } catch {
      offline('Could not open the folder picker. Refresh to reconnect.')
    }
  }
  refresh.onclick = connect
  get('.finish').onclick = hide
  get('.agent-result button').onclick = () => {
    if (!batch) return hide()
    port.postMessage({ type: 'cancel', id: batch.id })
  }
  send.onclick = event => {
    if (!event.isTrusted || send.disabled || !port) return
    stopPicking()
    editor.close()
    comments.close()
    const icon = get('.agent-result img')
    icon.src = logo(selected.id)
    icon.alt = icon.title = name()
    get('.agent-result b').textContent = model.value ? model.selectedOptions[0].text : name() + ' · Default model'
    get('.reasoning').textContent = effort.value || 'Default effort'
    batch = collect()
    update()
    showStatus('Starting ' + name() + '…')
    try {
      port.postMessage({ type: 'send', id: batch.id, agent: selected.id, project: project.value,
        model: model.value, effort: effort.value, changes: batch.changes })
    } catch {
      offline('Could not send. Refresh the connection.')
    }
  }
  root.addEventListener('changes', update)
  connect()
  return {
    get open() { return !menu.hidden || !result.hidden },
    hide,
    disconnect() { clearTimeout(folderTimer); port?.disconnect() }
  }
}
