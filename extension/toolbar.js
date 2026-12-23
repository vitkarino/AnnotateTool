;(() => {
  if (globalThis.closeAnnotateTool) return globalThis.closeAnnotateTool()

  const host = document.createElement('div')
  host.popover = 'manual'
  host.style.cssText = 'all:initial!important;position:fixed!important;inset:0!important;pointer-events:none!important'
  const root = host.attachShadow({ mode: 'closed' })
  root.innerHTML = `
    <style>
      :host { color-scheme: dark }
      * { box-sizing: border-box }
      .shield { position: absolute; inset: 0; pointer-events: auto; cursor: crosshair }
      .outline {
        position: absolute;
        inset: 0 auto auto 0;
        border-radius: 6px;
        outline: 2px solid #326bff;
        background: #326bff1a;
        transition: opacity 110ms, background 180ms;
      }
      .outline.locked { background: #326bff14 }
      .outline[hidden] { display: block; opacity: 0 }
      .badge {
        position: absolute;
        bottom: 100%;
        display: flex;
        gap: 6px;
        padding: 0 8px;
        border-radius: 5px 5px 0 0;
        background: #326bff;
        color: #cbdcff;
        font: 400 12px/22px system-ui, sans-serif;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
        direction: ltr;
      }
      .badge b { color: white; font-weight: 600; max-width: 40vw; overflow: hidden; text-overflow: ellipsis }
      .badge.below { top: 100%; bottom: auto; border-radius: 0 0 5px 5px }
      .badge.inside { top: 0; bottom: auto; border-radius: 0 0 5px 5px }
      .bar {
        position: absolute;
        bottom: max(22px, env(safe-area-inset-bottom));
        left: 50%;
        translate: -50% 0;
        width: min(680px, 100% - 20px);
        display: flex;
        align-items: center;
        padding: 10px 8px;
        border-radius: 14px;
        background: #1d1d1f;
        box-shadow: 0 9px 24px #0003;
        pointer-events: auto;
        font: 500 14px/1.25 system-ui, sans-serif;
        color: white;
        animation: enter 360ms cubic-bezier(.2,.95,.28,1.18);
      }
      @keyframes enter { from { opacity: 0; transform: translateY(24px) scale(.94) } }
      @keyframes exit { to { opacity: 0; transform: translateY(12px) scale(.96) } }
      @keyframes reveal { from { opacity: .4; transform: translateY(3px) } }
      .bar.closing { animation: exit 145ms ease-in forwards; pointer-events: none }
      button {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: none;
        padding: 0;
        border: none;
        height: 32px;
        width: 28px;
        border-radius: 9px;
        color: #b2b2b2;
        background: transparent;
        font: inherit;
        cursor: pointer;
        transition: color 160ms, transform 160ms, background 160ms, box-shadow 160ms;
      }
      button:hover { color: white }
      button:focus-visible { outline: 2px solid #83a8ff; outline-offset: 3px }
      button:active { transform: scale(.93) }
      svg { width: 16px; height: 16px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round }
      .pick, .edit { background: #2c2c2e; color: white }
      .pick { width: 32px; margin-right: 12px }
      .pick svg { width: 18px; height: 18px; transition: transform 180ms ease-out }
      .pick:hover svg { transform: rotate(-8deg) scale(1.1) }
      .pick[aria-pressed=true] { background: #326bff }
      .info { display: flex; align-items: center; flex: 0 1 auto; width: auto; min-width: 0; gap: 9px; font: 13px ui-monospace, monospace; color: #929297 }
      .info.changed { animation: reveal 170ms ease-out }
      strong { font-size: 14px; color: white }
      .selector { overflow: hidden; white-space: nowrap; text-overflow: ellipsis }
      .copy { margin: 0 auto 0 6px; color: #929297 }
      .copy:disabled { opacity: .35; cursor: default }
      .pick.copied, .copy.copied { color: #94dfb3; transform: scale(1.12) }
      .copy.failed { color: #ff9774 }
      .edit, .model { width: auto; height: 28px; gap: 6px; font-size: 13px; cursor: default }
      .edit { margin-left: 8px; padding: 0 11px; border-radius: 6px; font-weight: 400 }
      .edit svg, .copy svg { width: 14px; height: 14px }
      .divider { height: 24px; width: 1px; background: #414143; margin: 0 17px 0 9px }
      .model { color: white; margin-right: 18px }
      .model span { color: #929297; font-weight: 400; border-left: 1px solid #49494b; padding-left: 7px; line-height: 1 }
      .provider-logo { width: 16px; height: 16px; flex: none }
      .model b { max-width: 145px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
      .model .chevron { color: #929297; width: 13px }
      .send { width: 32px; background: #306bff; color: white; cursor: default }
      .send:hover { background: #4279ff }
      .send svg { transition: transform 180ms ease-out }
      .send:hover svg { transform: translate(1px,-1px) }
      @media (max-width: 620px) {
        .edit span, .model span { display: none }
        .edit { padding: 0 7px }
        .divider { margin: 0 8px }
        .model { margin-right: 9px }
      }
      @media (max-width: 480px) {
        .model b, .model img:not([hidden]) ~ .chevron { display: none }
        .pick { margin-right: 7px }
        .info { gap: 5px }
      }
      @media (max-width: 360px) { .model, .divider { display: none } .edit { margin-right: 6px } }
      @media (prefers-reduced-motion: reduce) {
        * { transition: none !important; animation-duration: 1ms !important }
      }
    </style>
    <div class="shield" hidden></div>
    <div class="outline" hidden><div class="badge" aria-hidden="true"><b></b><span></span></div></div>
    <div class="bar" role="group" aria-label="AnnotateTool">
      <button class="pick" aria-label="Annotate element" aria-pressed="false">
        <svg viewBox="0 0 24 24"><path d="M3 7V5a2 2 0 0 1 2-2h2m4 0h2m4 0h2a2 2 0 0 1 2 2v2M3 11v2m0 4v2a2 2 0 0 0 2 2h2M11 10l10 4-4.7 2.3L14 21z"/></svg>
      </button>
      <div class="info" aria-live="polite"><strong></strong><span class="selector"></span></div>
      <button class="copy" aria-label="Copy selector" title="Copy selector" disabled>
        <svg viewBox="0 0 24 24"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M5 16a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2"/></svg>
      </button>
      <button class="edit" disabled aria-label="Edit styles">
        <svg viewBox="0 0 24 24"><path d="m8 6-6 6 6 6m8-12 6 6-6 6"/></svg>
        <span>Edit styles</span>
      </button>
      <div class="divider"></div>
      <button class="model" aria-label="Choose agent" aria-expanded="false">
        <img class="provider-logo" alt="" hidden>
        <b style="font-weight:500">Choose agent</b><span hidden></span>
        <svg class="chevron" viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <button class="send" disabled aria-label="Send to agent" title="Send to agent">
        <svg viewBox="0 0 24 24"><path d="M22 2 2 10l9 3 3 9zM11 13 22 2"/></svg>
      </button>
    </div>
  `
  const get = selector => root.querySelector(selector)
  const bar = get('.bar')
  const shield = get('.shield')
  const outline = get('.outline')
  const badge = get('.badge')
  const dimensions = get('.badge span')
  const pick = get('.pick')
  const info = get('.info')
  const copy = get('.copy')
  const copyIcon = copy.innerHTML
  const pickIcon = pick.innerHTML
  const check = '<svg viewBox="0 0 24 24"><path d="m4 12 5 5L20 6"/></svg>'
  const comments = globalThis.createComments(root, selector)
  const editor = globalThis.createStyleEditor(root)
  const agent = globalThis.createAgent(root, comments, editor, selector, () => setPicking(false))
  let feedback, confirmation
  let selected, pointer, frame, current, className

  function selector(element) {
    const parent = element.parentElement
    const prefix = parent ? CSS.escape(parent.localName) + ' > ' : ''
    const classes = [...element.classList].map(name => '.' + CSS.escape(name)).join('')
    return prefix + CSS.escape(element.localName) + classes
  }

  function describe(element) {
    const title = element?.localName || '<>'
    const detail = element ? selector(element) : shield.hidden ? 'Pick an element' : 'Click an element'
    get('.edit').disabled = !element || !shield.hidden
    copy.disabled = !element || !shield.hidden
    if (get('strong').textContent === title && get('.selector').textContent === detail) return
    get('strong').textContent = title
    get('.selector').textContent = detail
    info.title = title + ' ' + detail
    info.classList.remove('changed')
    requestAnimationFrame(() => info.classList.add('changed'))
  }

  function hit({ clientX, clientY }) {
    return document.elementsFromPoint(clientX, clientY).find(element => element !== host)
  }

  function draw() {
    if (selected && !selected.isConnected) {
      selected = null
      editor.close()
    }
    const element = shield.hidden ? selected : pointer && hit(pointer)
    const classes = element?.getAttribute('class')
    if (element !== current || classes !== className) {
      current = element
      className = classes
      get('.badge b').textContent = element?.localName || ''
      describe(element)
    }
    outline.hidden = !element
    if (!element) comments.position(null)
    if (element) {
      const rect = element.getBoundingClientRect()
      const { x, y, width, height } = rect
      badge.hidden = y + height <= 0 || y >= innerHeight || x + width <= 0 || x >= innerWidth
      comments.position(shield.hidden && !badge.hidden && !editor.open && !agent.open ? element : null, rect)
      const size = Math.round(width) + ' × ' + Math.round(height)
      if (dimensions.textContent !== size) dimensions.textContent = size
      const left = Math.max(4, Math.min(x + 10, innerWidth - badge.offsetWidth - 8))
      const inside = y < 24 && y + height + 24 > innerHeight
      badge.classList.toggle('below', y < 24 && !inside)
      badge.classList.toggle('inside', inside)
      badge.style.left = left - x + 'px'
      badge.style.translate = inside ? '0 ' + Math.max(0, -y) + 'px' : ''
      outline.style.transform = 'translate(' + x + 'px,' + y + 'px)'
      outline.style.width = width + 'px'
      outline.style.height = height + 'px'
    }
    if (element || pointer) frame = requestAnimationFrame(draw)
  }

  function setPicking(active) {
    cancelAnimationFrame(frame)
    if (active) {
      agent.hide()
      comments.close()
      editor.close()
      clearTimeout(confirmation)
      pick.innerHTML = pickIcon
      pick.classList.remove('copied')
    }
    pointer = null
    shield.hidden = !active
    pick.setAttribute('aria-pressed', String(active))
    pick.title = active ? 'Cancel picking (Esc)' : 'Annotate element'
    outline.classList.toggle('locked', !active)
    describe(active ? null : selected)
    draw()
  }

  function escape(event) {
    if (event.key !== 'Escape') return
    event.stopImmediatePropagation()
    event.preventDefault()
    if (agent.open) agent.hide()
    else if (comments.open) comments.close()
    else if (editor.open) editor.close()
    else if (shield.hidden) close()
    else setPicking(false)
  }

  function close() {
    agent.disconnect()
    window.removeEventListener('keydown', escape, true)
    cancelAnimationFrame(frame)
    shield.hidden = outline.hidden = true
    bar.classList.add('closing')
    Promise.allSettled(bar.getAnimations().map(animation => animation.finished)).then(() => host.remove())
    delete globalThis.closeAnnotateTool
  }

  shield.onpointermove = event => {
    if (!pointer) frame = requestAnimationFrame(draw)
    pointer = event
  }
  shield.onpointerleave = () => {
    if (shield.hidden) return
    cancelAnimationFrame(frame)
    pointer = null
    draw()
  }
  shield.onclick = event => {
    event.stopPropagation()
    selected = hit(event)
    comments.onPick()
    setPicking(false)
    if (!selected) return
    pick.innerHTML = check
    pick.classList.add('copied')
    confirmation = setTimeout(() => {
      pick.innerHTML = pickIcon
      pick.classList.remove('copied')
    }, 950)
  }
  pick.onclick = () => setPicking(shield.hidden)
  get('.edit').onclick = () => {
    agent.hide()
    comments.close()
    editor.show(selected)
  }
  get('.count').addEventListener('click', () => {
    agent.hide()
    if (editor.open) editor.close()
    if (!shield.hidden) setPicking(false)
  })
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(selector(selected))
      copy.className = 'copy copied'
      copy.innerHTML = check
    } catch {
      copy.className = 'copy failed'
      copy.textContent = '!'
    }
    clearTimeout(feedback)
    feedback = setTimeout(() => {
      copy.className = 'copy'
      copy.innerHTML = copyIcon
    }, 1300)
  }
  window.addEventListener('keydown', escape, true)
  globalThis.closeAnnotateTool = close
  document.documentElement.append(host)
  host.showPopover()
  setPicking(true)
})()
