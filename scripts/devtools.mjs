// =============================================================================
// The system Chrome, headless, driven over the DevTools protocol with the
// WebSocket Node 22+ has: no dependency. `npm run motion:check` and
// `npm run record:demos` use it.
// =============================================================================
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const SYSTEM_CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

/**
 * Starts Chrome in a fresh profile and connects to it. `send` calls a method,
 * on a page when given its session; `listeners` hears every event; `close`
 * quits Chrome and deletes the profile.
 */
export async function launchChrome(chrome = SYSTEM_CHROME) {
  const profile = mkdtempSync(join(tmpdir(), 'devtools-profile-'))
  const browser = spawn(chrome, [
    '--headless',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--hide-scrollbars',
    'about:blank',
  ])
  const endpoint = await new Promise((resolve, reject) => {
    let said = ''
    browser.stderr.on('data', (chunk) => {
      said += chunk
      const found = said.match(/DevTools listening on (ws:\/\/\S+)/)
      if (found) resolve(found[1])
    })
    browser.on('error', reject)
    browser.on('exit', () => reject(new Error(`Chrome exited before it listened:\n${said}`)))
  })

  const socket = new WebSocket(endpoint)
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true })
    socket.addEventListener(
      'error',
      () => {
        browser.kill()
        reject(new Error(`Could not connect to Chrome at ${endpoint}`))
      },
      { once: true },
    )
  })
  let lastId = 0
  const pending = new Map()
  const listeners = new Set()
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data)
    const waiting = message.id && pending.get(message.id)
    if (!waiting) return listeners.forEach((listen) => listen(message))
    pending.delete(message.id)
    if (message.error) waiting.reject(new Error(message.error.message))
    else waiting.resolve(message.result)
  })
  // If Chrome goes away, every call still waiting fails instead of hanging the script.
  socket.addEventListener('close', () => {
    pending.forEach((waiting) => waiting.reject(new Error('Chrome closed the DevTools connection')))
    pending.clear()
  })

  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++lastId
      pending.set(id, { resolve, reject })
      socket.send(JSON.stringify({ id, method, params, sessionId }))
    })

  const close = async () => {
    socket.close()
    // A Chrome that already crashed has sent its exit, and waiting for another would hang.
    if (browser.exitCode === null && browser.signalCode === null) {
      const exited = new Promise((resolve) => browser.once('exit', resolve))
      browser.kill()
      await exited
    }
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
  }

  return { send, listeners, close }
}
