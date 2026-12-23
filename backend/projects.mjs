import { execFile } from 'node:child_process'
import { existsSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute } from 'node:path'
import { promisify } from 'node:util'

const exec = promisify(execFile)
const config = new URL('./config.json', import.meta.url)
export const readConfig = () => JSON.parse(readFileSync(config, 'utf8'))

const prompt = 'Choose a project folder to allow agent edits from AnnotateTool'
async function pick(signal) {
  const mac = process.platform === 'darwin'
  const dialogs = mac ? [
    ['/usr/bin/osascript', ['-l', 'JavaScript', '-e', `
      ObjC.import('AppKit')
      const app = $.NSApplication.sharedApplication
      app.setActivationPolicy($.NSApplicationActivationPolicyAccessory)
      const panel = $.NSOpenPanel.openPanel
      panel.canChooseDirectories = true
      panel.canChooseFiles = false
      panel.allowsMultipleSelection = false
      panel.message = "${prompt}"
      panel.prompt = "Choose folder"
      app.activateIgnoringOtherApps(true)
      panel.runModal === $.NSModalResponseOK ? ObjC.unwrap(panel.URL.path) : ""
    `]]
  ] : [
    ['/usr/bin/zenity', ['--file-selection', '--directory', '--title=' + prompt]],
    ['/usr/bin/kdialog', ['--title', prompt, '--getexistingdirectory', homedir()]]
  ]
  const dialog = dialogs.find(([path]) => existsSync(path))
  if (!dialog) throw new Error('No system folder picker found. Install Zenity or KDialog.')
  try {
    const { stdout } = await exec(...dialog, { signal, timeout: 180000 })
    return stdout.replace(/\n$/, '')
  } catch (error) {
    signal.throwIfAborted()
    if (error.killed) throw new Error('Folder picker timed out. Try again.')
    if (!mac && error.code === 1 && !error.stderr?.trim()) return ''
    throw new Error('Could not open the system folder picker.')
  }
}

export async function chooseProject(signal) {
  const path = await pick(signal)
  signal.throwIfAborted()
  if (!path) return { type: 'cancelled' }
  const project = realpathSync(path)
  if (!isAbsolute(path) || project === realpathSync(homedir()) || dirname(project) === project || !statSync(project).isDirectory()) {
    throw new Error('Choose a specific project folder.')
  }
  const data = readConfig()
  if (!data.projects.includes(project)) {
    data.projects.push(project)
    const temp = new URL('./config-' + process.pid + '.tmp', config)
    writeFileSync(temp, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 })
    renameSync(temp, config)
  }
  return { type: 'project', project, projects: data.projects }
}
