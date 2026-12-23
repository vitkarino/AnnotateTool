globalThis.createStyleEditor = root => {
  const get = selector => root.querySelector(selector)
  const bar = get('.bar')
  const edit = get('.edit')
  const field = (label, prop, title = prop) => `
    <label class="field">${label}<input aria-label="${title}" data-prop="${prop}" spellcheck="false"></label>`
  const fill = (label, prop) => `
    <div class="field fill">
      <input type="color" aria-label="${label} picker" data-color="${prop}">
      <input aria-label="${label}" data-prop="${prop}" spellcheck="false">
      ${label}<input aria-label="${label} alpha" data-alpha="${prop}">
    </div>`
  const axes = ['width', 'height']
  const positions = ['start', 'center', 'end']
  const alignment = positions.flatMap(y => positions.map(x =>
    `<button data-x="${x}" data-y="${y}" aria-label="Align ${y} ${x}"></button>`
  )).join('')
  edit.insertAdjacentHTML('afterend', `
    <div class="modes" hidden>
      <button data-tab="design">Design</button><button data-tab="css">CSS</button>
    </div>
    <section class="panel" hidden>
      <div class="design">
        <div class="column">
          <h3>Flex Layout</h3>
          <div class="directions">
            <button data-direction="grid" title="Grid" aria-label="Grid">⊞</button>
            <button data-direction="column" title="Column" aria-label="Column">↓</button>
            <button data-direction="row" title="Row" aria-label="Row">→</button>
          </div>
          <div class="pair">
            <div><h4>Alignment</h4><div class="alignment">${alignment}</div></div>
            <div><h4>Gap</h4>
              <div class="spacing"><input type="radio" name="spacing" value="fixed" aria-label="Fixed gap">${field('↔','gap')}</div>
              <label><input type="radio" name="spacing" value="space-between">Space Between</label>
              <label><input type="radio" name="spacing" value="space-around">Space Around</label>
            </div>
          </div>
          <h4>Padding</h4>
          <div class="pair">${['top','right','bottom','left'].map(side => field(side[0].toUpperCase(), 'padding-' + side)).join('')}</div>
          <h4>Dimensions</h4>
          <div class="pair">
            ${field('W','width')}${field('H','height')}
            ${['Fill','Hug'].flatMap(mode => axes.map(axis =>
              `<label><input type="checkbox" data-axis="${axis}" value="${mode === 'Fill' ? '100%' : 'fit-content'}">${mode} ${axis}</label>`
            )).join('')}
          </div>
        </div>
        <div class="column">
          <h3>Fill</h3>
          ${fill('Color','color')}${fill('Background','background-color')}
          <h3>Border &amp; Effects</h3>
          <div class="pair">
            ${field('Radius','border-radius')}${field('Border','border')}
          </div>
          ${field('Opacity','opacity')}
        </div>
      </div>
      <textarea aria-label="CSS declarations" spellcheck="false" placeholder="Enter CSS declarations, e.g. padding: 12px;" hidden></textarea>
      <footer><button class="reset">Reset styles</button><button class="done">Done</button></footer>
    </section>
  `)
  const style = document.createElement('style')
  style.textContent = `
    [hidden]:not(.outline) { display: none !important }
    .edit:enabled { cursor: pointer }
    .edit:enabled:hover, .panel button:hover { background: #39393c }
    .panel, .modes { font: 12px/1.3 system-ui, sans-serif; color-scheme: dark }
    .panel {
      position: absolute; bottom: 100%; left: 0; width: 100%;
      border-radius: 14px 14px 0 0; background: #1d1d1f;
      border-bottom: 1px solid #39393c; overflow: auto;
      max-height: calc(100dvh - 100px); overscroll-behavior: contain;
      box-shadow: 0 -10px 26px #0001;
      animation: reveal 190ms ease-out;
    }
    .bar:has(.panel:not([hidden])) { border-radius: 0 0 14px 14px }
    .design { display: grid; grid-template-columns: 1fr 1fr }
    .column { min-width: 0; padding: 14px 16px }
    .column + .column { border-left: 1px solid #39393c }
    h3, h4 { margin: 0 0 8px; font-weight: 500; font-size: 13px }
    h4 { margin: 10px 0 6px; color: #aaaab0; font-size: 12px; font-weight: 400 }
    .fill + h3 { border-top: 1px solid #39393c; margin: 13px -16px 0; padding: 13px 16px 8px }
    .pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px }
    .modes, .directions, .alignment, .field { background: #2c2c2e; border-radius: 6px }
    .modes, .directions { display: flex; padding: 2px }
    .modes button, .directions button, footer button { height: 25px; width: auto; padding: 0 10px; border-radius: 5px }
    .directions button { flex: 1; font-size: 17px }
    .panel button[aria-pressed=true], .modes button[aria-pressed=true] { background: #414144; color: white }
    .alignment { display: grid; grid-template-columns: repeat(3,1fr); padding: 2px }
    .alignment button { width: 100%; height: 25px; border-radius: 4px }
    .alignment button::before { content: ''; width: 3px; height: 3px; border-radius: 50%; background: #929297; transition: transform 150ms }
    .alignment button[aria-pressed=true] { background: transparent }
    .alignment button[aria-pressed=true]::before { background: #4777ff; transform: scale(2.7); border-radius: 1px }
    label, .spacing, .field { display: flex; align-items: center; gap: 6px; min-width: 0 }
    .spacing + label, .spacing + label + label { margin-top: 6px }
    .field { padding: 0 8px; height: 30px; color: #aaaab0; transition: box-shadow 120ms }
    .field:focus-within { box-shadow: inset 0 0 0 1px #4777ff }
    .field:has([aria-invalid=true]) { box-shadow: inset 0 0 0 1px #ee806d }
    input { margin: 0; accent-color: white; font: inherit; min-width: 0 }
    input[type] { flex: none; cursor: pointer }
    input:not([type]), textarea { color: white; background: transparent; border: 0; outline: none; padding: 0; width: 100% }
    input[type=color] { width: 18px; height: 18px; padding: 0; border: 0; background: transparent }
    input::-webkit-color-swatch-wrapper { padding: 0 }
    input::-webkit-color-swatch { border: 1px solid #555; border-radius: 4px }
    .field input[data-alpha] { width: 45px; flex: none; color: #ccc; text-align: right }
    .fill + .fill, .pair + .field { margin-top: 8px }
    textarea { display: block; height: 300px; resize: vertical; padding: 16px; font: 13px/1.65 ui-monospace,monospace; color: #cadbff }
    footer { display: flex; justify-content: space-between; padding: 8px 12px; position: sticky; bottom: 0; background: #1d1d1f; border-top: 1px solid #39393c }
    footer .done { color: white; background: #363638 }
    @media(max-width: 600px) {
      .design { grid-template-columns: 1fr }
      .column + .column { border: 0; border-top: 1px solid #39393c }
      .modes button { padding: 0 6px }
    }
    @media(max-width: 390px) { .bar:has(.panel:not([hidden])) .model { display: none } }
  `
  root.append(style)

  const panel = get('.panel')
  const modes = get('.modes')
  const css = get('textarea')
  const all = selector => root.querySelectorAll(selector)
  const edits = globalThis.annotateEdits ??= new Map()
  let target, draft, originals

  function apply() {
    if (draft.length) edits.set(target, { draft, originals })
    else edits.delete(target)
    root.dispatchEvent(new Event('changes'))
    for (const [key, previous] of originals) {
      if (draft.getPropertyValue(key)) continue
      target.style.setProperty(key, ...previous)
      originals.delete(key)
    }
    for (const key of draft) {
      if (!originals.has(key)) {
        originals.set(key, [target.style.getPropertyValue(key), target.style.getPropertyPriority(key)])
      }
      target.style.setProperty(key, draft.getPropertyValue(key), 'important')
    }
  }

  function change(values) {
    for (const [key, value] of Object.entries(values)) draft.setProperty(key, value)
    apply()
  }

  function syncLayout() {
    const computed = getComputedStyle(target)
    const grid = computed.display.includes('grid')
    const column = computed.flexDirection.startsWith('column') && !grid
    const direction = grid ? 'grid' : computed.display.includes('flex') ? computed.flexDirection : ''
    for (const button of all('[data-direction]')) {
      button.setAttribute('aria-pressed', button.dataset.direction === direction)
    }
    const main = computed.justifyContent
    const cross = computed.alignItems
    for (const button of all('[data-x]')) {
      const { x, y } = button.dataset
      const matches = (value, pos) => value.endsWith(pos) || (pos === 'start' && value === 'normal')
      button.setAttribute('aria-pressed', matches(main, column ? y : x) && matches(cross, column ? x : y))
    }
    for (const radio of all('[name=spacing]')) {
      radio.checked = radio.value === (main.startsWith('space-') ? main : 'fixed')
    }
    for (const box of all('[data-axis]')) box.checked = target.style[box.dataset.axis] === box.value
  }

  function syncColor(prop, active) {
    const value = getComputedStyle(target).getPropertyValue(prop)
    const channels = value.match(/^rgba?\((\d+), (\d+), (\d+)(?:, ([\d.]+))?\)$/)
    const text = get('[data-prop="' + prop + '"]')
    const alpha = get('[data-alpha="' + prop + '"]')
    const picker = get('[data-color="' + prop + '"]')
    const hex = channels && '#' + channels.slice(1, 4).map(n => Number(n).toString(16).padStart(2, '0')).join('')
    if (hex) picker.value = hex
    if (text !== active) text.value = channels?.[4] === '0' ? 'transparent' : hex || value
    if (alpha !== active) alpha.value = Math.round(Number(channels?.[4] ?? 1) * 100) + '%'
  }

  function refresh() {
    const computed = getComputedStyle(target)
    syncLayout()
    for (const input of all('input')) input.removeAttribute('aria-invalid')
    for (const input of all('[data-prop]')) {
      const key = input.dataset.prop
      const value = draft.getPropertyValue(key) || computed.getPropertyValue(key)
      if (key === 'opacity') input.value = Math.round(computed.opacity * 100) + '%'
      else if (key === 'border' && computed.borderStyle === 'none') input.value = 'none'
      else if (key === 'gap' && value === 'normal') input.value = '0'
      else input.value = value
    }
    syncColor('color')
    syncColor('background-color')
  }

  function length(value) {
    return /^-?(?:\d+\.?\d*|\.\d+)$/.test(value) ? value + 'px' : value
  }

  panel.oninput = event => {
    const input = event.target
    let { prop, color, alpha, axis } = input.dataset
    let value = input.value.trim()
    if (input === css) {
      draft.cssText = value
      apply()
      return
    }
    if (axis) {
      change({ [axis]: input.checked ? value : '' })
      refresh()
      return
    }
    if (input.name === 'spacing') {
      change({ ...layout(), 'justify-content': value === 'fixed' ? 'start' : value })
      syncLayout()
      return
    }
    if (alpha || color) {
      prop = alpha || color
      const percent = get('[data-alpha="' + prop + '"]').value.replace(/%$/, '')
      const amount = color && Number(percent) === 0 ? 100 : Number(percent)
      const valid = percent !== '' && amount >= 0 && amount <= 100
      input.setAttribute('aria-invalid', !valid)
      if (!valid) return
      value = get('[data-color="' + prop + '"]').value + Math.round(amount * 2.55 + 1e-8).toString(16).padStart(2, '0')
    } else if (prop === 'opacity' && Number(value) > 1) value += '%'
    else if (prop !== 'opacity' && prop !== 'border') value = length(value)

    const valid = !value || CSS.supports(prop, value)
    input.setAttribute('aria-invalid', !valid)
    if (!valid) return
    if (prop === 'gap') {
      const distributed = getComputedStyle(target).justifyContent.startsWith('space-')
      change({ ...layout(), ...(distributed && { 'justify-content': 'start' }), gap: value })
    } else change({ [prop]: value })
    if (prop.endsWith('color')) syncColor(prop, input)
    syncLayout()
  }

  function layout() {
    const display = getComputedStyle(target).display
    return display.includes('flex') || display.includes('grid') ? {} : { display: 'flex' }
  }

  for (const button of all('[data-direction]')) {
    button.onclick = () => {
      const direction = button.dataset.direction
      change(direction === 'grid' ? { display: 'grid' } : { display: 'flex', 'flex-direction': direction })
      refresh()
    }
  }
  for (const button of all('[data-x]')) {
    button.onclick = () => {
      const computed = getComputedStyle(target)
      const column = !computed.display.includes('grid') && computed.flexDirection.startsWith('column')
      const { x, y } = button.dataset
      change({ ...layout(), 'justify-content': column ? y : x, 'align-items': column ? x : y })
      syncLayout()
    }
  }

  function switchTab(tab) {
    for (const button of all('[data-tab]')) button.setAttribute('aria-pressed', button.dataset.tab === tab)
    css.hidden = tab !== 'css'
    get('.design').hidden = !css.hidden
    if (css.hidden) refresh()
    else css.value = draft.cssText.replaceAll('; ', ';\n')
  }

  function close() {
    panel.hidden = modes.hidden = true
    edit.hidden = false
    target = draft = originals = null
  }

  for (const button of all('[data-tab]')) button.onclick = () => switchTab(button.dataset.tab)
  get('.done').onclick = close
  get('.reset').onclick = () => {
    draft.cssText = ''
    apply()
    switchTab(css.hidden ? 'design' : 'css')
  }
  return {
    pending: edits,
    clear(sent) {
      for (const { element, css } of sent) {
        const edit = edits.get(element)
        if (!edit || edit.draft.cssText !== css) continue
        for (const [key, previous] of edit.originals) {
          if (element.style.getPropertyValue(key) === edit.draft.getPropertyValue(key) &&
              element.style.getPropertyPriority(key) === 'important') {
            element.style.setProperty(key, ...previous)
          }
        }
        edits.delete(element)
        if (target === element) close()
      }
    },
    get open() { return !panel.hidden },
    close,
    show(element) {
      target = element
      const saved = edits.get(target)
      draft = saved?.draft ?? document.createElement('div').style
      originals = saved?.originals ?? new Map()
      edit.hidden = true
      panel.hidden = modes.hidden = false
      switchTab('design')
    }
  }
}
