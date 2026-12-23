#!/usr/bin/env node
import { createHash } from 'node:crypto'
import { accessSync, constants, copyFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const home = homedir()
const folder = join(home, '.annotatetool')
const name = 'com.annotatetool.host'
const configPath = join(folder, 'config.json')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const write = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 })
const quote = value => "'" + value.replaceAll("'", "'\\''") + "'"

function extensionId() {
  const { key } = read(new URL('../extension/manifest.json', import.meta.url))
  return createHash('sha256').update(Buffer.from(key, 'base64')).digest('hex').slice(0, 32)
    .replace(/./g, digit => 'abcdefghijklmnop'[parseInt(digit, 16)])
}

function detectBrowsers(requested) {
  const mac = process.platform === 'darwin'
  if (!mac && process.platform !== 'linux') throw new Error('Unsupported platform')
  const profiles = mac ? {
    chrome: ['Google/Chrome', 'Google Chrome'],
    chromium: ['Chromium', 'Chromium'],
    'chrome-testing': ['Google/ChromeForTesting', 'Google Chrome for Testing'],
    dia: ['Dia/User Data', 'Dia'],
    codex: ['Codex', 'ChatGPT', 'Codex'],
    arc: ['Arc/User Data', 'Arc'],
    brave: ['BraveSoftware/Brave-Browser', 'Brave Browser'],
    edge: ['Microsoft Edge', 'Microsoft Edge'],
    vivaldi: ['Vivaldi', 'Vivaldi']
  } : {
    chrome: ['google-chrome', 'google-chrome', 'google-chrome-stable'],
    chromium: ['chromium', 'chromium', 'chromium-browser'],
    'chrome-testing': ['google-chrome-for-testing', 'google-chrome-for-testing'],
    brave: ['BraveSoftware/Brave-Browser', 'brave-browser', 'brave-browser-stable', 'brave'],
    edge: ['microsoft-edge', 'microsoft-edge', 'microsoft-edge-stable'],
    vivaldi: ['vivaldi', 'vivaldi', 'vivaldi-stable']
  }
  const base = mac ? join(home, 'Library/Application Support') : process.env.XDG_CONFIG_HOME || join(home, '.config')
  const dirs = mac ? ['/Applications', join(home, 'Applications')] : process.env.PATH.split(':').filter(Boolean)
  function installed(name) {
    const binary = mac ? join(name + '.app', 'Contents/MacOS', name) : name
    return dirs.some(dir => {
      const file = statSync(join(dir, binary), { throwIfNoEntry: false })
      return file?.isFile() && (file.mode & 0o111)
    })
  }
  const browsers = []
  for (const [browser, [profile, ...names]] of Object.entries(profiles)) {
    if (requested ? browser !== requested : !names.some(installed)) continue
    const locations = [profile]
    if (browser === 'dia') locations.push('Google/Chrome')
    if (browser === 'codex') locations.push('OpenAI/Codex')
    for (const location of locations) {
      const path = join(base, location, 'NativeMessagingHosts')
      if (!browsers.some(([, dir]) => dir === path)) browsers.push([browser, path])
    }
  }
  if (!browsers.length) {
    if (requested) throw new Error('Unsupported browser: ' + requested)
    throw new Error('No supported browsers detected. Choose one with --browser NAME.')
  }
  return browsers
}

function install() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      browser: { type: 'string' },
      'extension-id': { type: 'string' },
      claude: { type: 'string' },
      codex: { type: 'string' }
    }
  })
  if (positionals.length !== 1 || positionals[0] !== 'install') {
    throw new Error('Usage: annotatetool install [--browser chrome|chromium|chrome-testing|dia|codex|arc|brave|edge|vivaldi] [--extension-id ID] [--claude PATH] [--codex PATH]')
  }
  const browsers = detectBrowsers(values.browser)
  const id = values['extension-id'] ?? extensionId()
  if (!/^[a-p]{32}$/.test(id)) throw new Error('Invalid Chromium extension ID')

  const config = existsSync(configPath) ? read(configPath) : { projects: [] }
  const paths = [...process.env.PATH.split(':'), join(home, '.local/bin')]
  const bins = []
  for (const name of ['claude', 'codex']) {
    const candidates = values[name] ? [resolve(values[name])] : [
      config[name], ...paths.filter(path => path.startsWith('/') && !path.includes('/node_modules/')).map(path => join(path, name))
    ]
    config[name] = candidates.find(path => {
      if (!path) return false
      try {
        accessSync(path, constants.X_OK)
        return statSync(path).isFile()
      } catch {
        return false
      }
    })
    if (config[name]) bins.push(dirname(config[name]))
    else if (values[name]) throw new Error('Invalid executable for --' + name)
  }
  if (!bins.length) throw new Error('Install Claude Code or Codex, or supply --claude PATH or --codex PATH.')

  mkdirSync(folder, { recursive: true, mode: 0o700 })
  for (const file of ['host.mjs', 'agents.mjs', 'projects.mjs']) copyFileSync(join(import.meta.dirname, file), join(folder, file))
  write(configPath, config)
  const launcher = join(folder, 'launch')
  const path = [dirname(process.execPath), ...bins, '/usr/local/bin', '/usr/bin', '/bin'].join(':')
  writeFileSync(launcher, `#!/bin/sh
export PATH=${quote(path)}
exec ${quote(process.execPath)} ${quote(join(folder, 'host.mjs'))} "$@"
`, { mode: 0o700 })
  const manifest = {
    name, description: 'AnnotateTool', path: launcher, type: 'stdio',
    allowed_origins: ['chrome-extension://' + id + '/']
  }
  for (const [browser, path] of browsers) {
    mkdirSync(path, { recursive: true })
    write(join(path, name + '.json'), manifest)
    console.log('Installed', name, 'for', browser, id)
  }
  console.log('Registered projects:', config.projects.map(path => basename(path)).join(', ') || 'none (choose a folder in AnnotateTool)')
}

try {
  install()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
