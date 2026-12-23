chrome.action.onClicked.addListener(async ({ id }) => {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: id },
      files: ['vendor/markdown-it.min.js', 'editor.js', 'comments.js', 'agent.js', 'toolbar.js']
    })
  } catch (error) {
    console.warn('Cannot open AnnotateTool on this page', error)
  }
})

chrome.runtime.onConnect.addListener(port => {
  const sender = port.sender
  if (port.name !== 'annotatetool' || sender?.id !== chrome.runtime.id ||
      !sender.tab || sender.frameId !== 0 || !/^https?:\/\//.test(sender.url)) {
    port.disconnect()
    return
  }

  const host = chrome.runtime.connectNative('com.annotatetool.host')
  let closed = false
  port.onDisconnect.addListener(() => {
    closed = true
    host.disconnect()
  })
  host.onDisconnect.addListener(() => {
    const message = chrome.runtime.lastError?.message || 'Native host disconnected'
    if (closed) return
    port.postMessage({ type: 'disconnected', message })
    port.disconnect()
  })
  host.onMessage.addListener(event => {
    if (!closed) port.postMessage(event)
  })
  port.onMessage.addListener(request => {
    if (!['discover', 'chooseProject', 'send', 'cancel'].includes(request?.type)) return
    host.postMessage({ ...request, url: sender.url })
  })
  host.postMessage({ type: 'discover', id: 'init' })
})
