globalThis.createComments = (root, selector) => {
  const comments = globalThis.annotateComments ??= []
  const drafts = new WeakMap()
  const get = query => root.querySelector(query)
  const bar = get('.bar')
  let target, submitted

  bar.insertAdjacentHTML('beforebegin', `
    <form class="comment" hidden>
      <input aria-label="Add a comment" placeholder="Add a comment..." autocomplete="off">
      <button aria-label="Save comment" disabled>
        <svg viewBox="0 0 24 24"><path d="m5 12 5 5 9-11"/></svg>
      </button>
    </form>
  `)
  get('.send').insertAdjacentHTML('beforebegin', `
    <button class="count" aria-expanded="false" title="Comments" hidden></button>
    <section class="comments" aria-label="Comments" hidden>
      <header>Comments<button aria-label="Close comments">×</button></header>
      <div class="items"></div>
    </section>
  `)
  const style = document.createElement('style')
  style.textContent = `
    .comment, .comments {
      position: absolute; pointer-events: auto; color: white;
      font: 400 13px/1.4 system-ui, sans-serif;
      box-shadow: 0 6px 22px #0003; animation: reveal 180ms ease-out;
    }
    .comment {
      display: flex; align-items: center; gap: 8px; margin: 0;
      width: min(244px, 100% - 16px); padding: 7px 8px 7px 17px;
      background: #2d2d2e; border-radius: 24px;
    }
    .comment input, .comments input {
      min-width: 0; flex: 1; color: white; background: transparent;
      font: inherit; border: 0; outline: none; padding: 0;
    }
    .comment input::placeholder { color: #a3a3a6 }
    .comment:focus-within { box-shadow: 0 6px 22px #0003, 0 0 0 2px #ffffff40 }
    .comment button, .count {
      width: 28px; height: 28px; border-radius: 50%; background: #326bff; color: white;
    }
    .comment button:disabled { background: #868686; color: #292929; cursor: default }
    .comment button:enabled:hover, .count:hover { transform: scale(1.07) }
    .count {
      min-width: 24px; width: auto; padding: 0 6px; height: 24px; margin-right: 9px;
      font: 600 12px system-ui; animation: reveal 180ms ease-out;
    }
    .count[aria-expanded=true] { background: white; color: #245bdf }
    .comments {
      right: 0; bottom: calc(100% + 8px); width: min(338px, 100%);
      background: #1d1d1f; border: 1px solid #ffffff1c; border-radius: 14px;
      overflow: hidden;
    }
    .comments header, .comments .row { display: flex; align-items: center; gap: 6px }
    .comments header { padding: 8px 10px 8px 15px; justify-content: space-between; font-weight: 600 }
    .comments header button { font: 19px system-ui; height: 26px }
    .items { max-height: min(45dvh, 340px); overflow: auto; overscroll-behavior: contain }
    .items article { padding: 10px 14px 13px; border-top: 1px solid #38383a }
    .items code { flex: 1; min-width: 0; font: 12px ui-monospace, monospace; color: #aebdff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap }
    .items button { width: auto; height: 26px; padding: 0 6px; font-size: 12px }
    .comments button:hover { background: #ffffff12 }
    .items .remove:hover { color: #ff918b }
    .items p { margin: 5px 0 0; overflow-wrap: anywhere; white-space: pre-wrap }
    .comments .items input {
      margin-top: 7px; width: 100%; padding: 8px 10px; background: #303033;
      border: 1px solid #626269; border-radius: 7px; caret-color: #92b2ff;
      transition: border-color 140ms, box-shadow 140ms;
    }
    .comments .items input:focus {
      border-color: #799fff; box-shadow: 0 0 0 3px #326bff38;
    }
    .items button:disabled { opacity: .4; cursor: default }
    @media(max-width: 420px) { .bar:has(.count:not([hidden])) .model { display: none } }
  `
  root.append(style)
  const form = get('.comment')
  const input = get('.comment input')
  const submit = get('.comment button')
  const count = get('.count')
  const list = get('.comments')
  const items = get('.items')

  function toggle(open) {
    list.hidden = !open
    count.setAttribute('aria-expanded', String(open))
  }

  function render() {
    root.dispatchEvent(new Event('changes'))
    count.hidden = !comments.length
    count.textContent = comments.length
    count.setAttribute('aria-label', 'Comments (' + comments.length + ')')
    if (!comments.length) toggle(false)
    items.replaceChildren()
    for (const comment of comments) {
      const item = document.createElement('article')
      item.innerHTML = `
        <div class="row"><code></code><button>Edit</button><button class="remove">Remove</button></div>
        <p></p><input type="text" aria-label="Edit comment" hidden>
      `
      const label = item.querySelector('code')
      const body = item.querySelector('p')
      const field = item.querySelector('input')
      const [edit, remove] = item.querySelectorAll('button')
      label.textContent = label.title = comment.selector
      body.textContent = comment.text
      function editing(active) {
        field.hidden = !active
        body.hidden = active
        edit.textContent = active ? 'Save' : 'Edit'
        remove.textContent = active ? 'Cancel' : 'Remove'
        edit.disabled = false
        if (active) {
          field.value = comment.text
          field.focus()
          field.select()
        }
      }
      edit.onclick = () => {
        if (field.hidden) return editing(true)
        body.textContent = comment.text = field.value.trim()
        editing(false)
      }
      field.oninput = () => { edit.disabled = !field.value.trim() }
      field.onkeydown = event => {
        if (event.key === 'Enter' && !event.isComposing) edit.click()
      }
      remove.onclick = () => {
        if (!field.hidden) return editing(false)
        comments.splice(comments.indexOf(comment), 1)
        render()
      }
      items.append(item)
    }
  }

  form.onkeydown = list.onkeydown = event => event.stopPropagation()
  input.oninput = () => {
    drafts.set(target, input.value)
    submit.disabled = !input.value.trim()
  }
  form.onsubmit = event => {
    event.preventDefault()
    if (!target || !input.value.trim()) return
    comments.push({ element: target, selector: selector(target), text: input.value.trim() })
    input.value = ''
    input.oninput()
    render()
    submitted = target
    form.hidden = true
    count.focus({ preventScroll: true })
  }
  count.onclick = () => toggle(list.hidden)
  get('.comments header button').onclick = () => toggle(false)
  render()

  return {
    pending: comments,
    clear(sent) {
      for (const { item, text } of sent) {
        const index = comments.indexOf(item)
        if (index >= 0 && item.text === text) comments.splice(index, 1)
      }
      render()
    },
    get open() { return !list.hidden },
    onPick() { submitted = null },
    close() { toggle(false) },
    position(element, rect) {
      if (target !== element) {
        target = element
        input.value = drafts.get(target) || ''
        submit.disabled = !input.value.trim()
      }
      form.hidden = !target || target === submitted || !list.hidden
      if (form.hidden) return
      const { x, y, height } = rect
      const bottom = bar.getBoundingClientRect().top - 52
      const above = y - 72
      const below = y + height + (y < 24 ? 30 : 8)
      const top = above >= 8 ? above : below <= bottom ? below : 8
      form.style.top = Math.min(top, bottom) + 'px'
      form.style.left = Math.max(8, Math.min(x, innerWidth - form.offsetWidth - 8)) + 'px'
    }
  }
}
