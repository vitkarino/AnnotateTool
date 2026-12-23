import { realpathSync } from 'node:fs'
import { endianness } from 'node:os'
import { discover, run } from './agents.mjs'
import { chooseProject, readConfig } from './projects.mjs'

const { claude, codex } = readConfig()
const binaries = new Map(Object.entries({ claude, codex }).filter(([, path]) => path))
let agents = []
const endian = endianness()
const limit = 1024 * 1024
let active, disconnected = false

function send(message) {
  if (disconnected) return
  const body = Buffer.from(JSON.stringify(message))
  if (body.length >= limit) return send({ type: 'error', id: message.id, message: 'Response too large' })
  const header = Buffer.alloc(4)
  header['writeUInt32' + endian](body.length)
  process.stdout.write(Buffer.concat([header, body]))
}

async function handle(request) {
  const id = request?.id
  if (typeof id !== 'string' || !id.length || id.length > 100) {
    return send({ type: 'error', message: 'Invalid request ID' })
  }
  const emit = event => send({ ...event, id })
  try {
    if (request.type === 'discover') {
      agents = await Promise.all([...binaries].map(([id, bin]) => discover(id, bin, true)))
      emit({ type: 'agents', agents, projects: readConfig().projects })
      return
    }
    if (request.type === 'cancel') {
      if (active?.id !== id) throw new Error('No matching request')
      active.controller.abort()
      return
    }
    if (active) throw new Error('Another request is running')
    const controller = new AbortController()
    active = { id, controller }
    try {
      if (request.type === 'chooseProject') {
        emit({ type: 'choosing' })
        return emit(await chooseProject(controller.signal))
      }
      if (request.type !== 'send' || !binaries.has(request.agent)) throw new Error('Unsupported request or agent')
      const cwd = request.project
      if (!readConfig().projects.includes(cwd) || realpathSync(cwd) !== cwd) throw new Error('Choose a project folder')
      const bin = binaries.get(request.agent)
      const status = await discover(request.agent, bin)
      if (!status.connected) throw new Error(status.error)
      const agent = agents.find(item => item.id === request.agent)
      if (!agent?.connected) throw new Error('Refresh agent discovery first')
      controller.signal.throwIfAborted()
      emit(await run(bin, agent, cwd, request, controller.signal, emit))
    } finally {
      active = null
    }
  } catch (error) {
    if (error.name === 'AbortError') emit({ type: 'cancelled' })
    else emit({ type: 'error', message: error.message.slice(0, 4096) })
  }
}

function disconnect() {
  disconnected = true
  active?.controller.abort()
  process.stdin.destroy()
}

process.stdout.on('error', disconnect)
process.on('SIGTERM', disconnect)
let buffer = Buffer.alloc(0)
try {
  for await (const chunk of process.stdin) {
    buffer = Buffer.concat([buffer, chunk])
    while (buffer.length >= 4) {
      const size = buffer['readUInt32' + endian](0)
      if (!size || size > limit) throw new Error('Invalid frame size')
      if (buffer.length < size + 4) break
      const body = buffer.subarray(4, size + 4)
      buffer = buffer.subarray(size + 4)
      try {
        void handle(JSON.parse(body.toString('utf8')))
      } catch {
        send({ type: 'error', message: 'Invalid JSON' })
      }
    }
  }
} finally {
  disconnect()
}
