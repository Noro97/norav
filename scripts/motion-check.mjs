#!/usr/bin/env node
// `npm run motion:check`: proves a visual's motion costs nothing, in the system Chrome, with no
// dependency. Node 22+ has WebSocket, and Chrome speaks the DevTools protocol over it. The
// procedure around it is "Checking motion" in docs/DESIGN_SYSTEM.md.
//
//   npm run motion:check -- [--base http://localhost:4173] [--paths /,/ru/] [--widths 1440,1024,375,320]
//                           [--hold-ms 3000] [--hold /assets/motion-] [--out DIR] [--chrome PATH]
//
// For every page and width, with reduced motion off and on, it loads the page, reads the first
// screen 1.5 s after `load`, and again once a held chunk has arrived and played. It reports
// layout shifts, the LCP element, the motion, diagram and WebGL chunks fetched, and whether the
// drawing shows. With --hold-ms, a proxy in front of --base holds back every request whose path
// contains --hold.
// cms.norav.dev answers only norav.dev's origin, so its GETs are fetched from Node and answered
// for localhost. Exits 1 on a console error, sideways scroll, or anything on the first screen
// moving between the two reads.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const args = Object.fromEntries(
  process.argv.slice(2).flatMap((arg, i, all) => (arg.startsWith('--') ? [[arg.slice(2), all[i + 1]]] : [])),
)
const base = new URL(args.base ?? 'http://localhost:4173')
const paths = (args.paths ?? '/,/ru/').split(',')
const widths = (args.widths ?? '1440,1024,375,320').split(',').map(Number)
const holdMs = Number(args['hold-ms'] ?? 0)
const hold = args.hold ?? '/assets/motion-'
const out = args.out ?? join(tmpdir(), 'motion-check')
const chrome = args.chrome ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
/** When the first screen is read, after `load`: past the fonts, before most motion has played. */
const FIRST_READ_MS = 1500
/** Long enough for a held chunk's motion to play through after it arrives. */
const PLAY_MS = 4000
const HEIGHT = 900
const PHONE_WIDTH = 768
/** A page that hasn't fired `load` by now fails, rather than leaving the check waiting. */
const LOAD_TIMEOUT_MS = 30_000
/** The lazy chunks `npm run chunks:check` budgets by name: what a visual and its motion load. */
const VISUAL_CHUNK = /\/(motion|diagrams|gl)-[^/]*\.js/
mkdirSync(out, { recursive: true })
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

let origin = base.origin
let proxy
if (holdMs > 0) {
  proxy = http.createServer((req, res) => {
    const forward = () => {
      const upstream = http.request(
        { host: base.hostname, port: base.port, path: req.url, method: req.method, headers: req.headers },
        (answer) => {
          res.writeHead(answer.statusCode, answer.headers)
          answer.pipe(res)
        },
      )
      upstream.on('error', () => res.destroy())
      req.pipe(upstream)
    }
    if (req.url.includes(hold)) setTimeout(forward, holdMs)
    else forward()
  })
  await new Promise((resolve) => proxy.listen(0, resolve))
  origin = `http://localhost:${proxy.address().port}`
}

const profile = mkdtempSync(join(tmpdir(), 'motion-check-profile-'))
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
await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }))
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
// If Chrome goes away, every call still waiting fails instead of hanging the check.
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

/** Runs in the page before its own scripts: every layout shift, and the latest LCP element. */
const OBSERVE = `
  const name = (node) => node ? node.nodeName.toLowerCase() + (typeof node.className === 'string' && node.className ? '.' + node.className.split(' ')[0] : '') : '?'
  window.__shifts = []
  window.__lcp = null
  new PerformanceObserver((list) => list.getEntries().forEach((entry) => window.__shifts.push({
    value: entry.value, at: Math.round(entry.startTime), from: (entry.sources ?? []).map((source) => name(source.node)).join(' '),
  }))).observe({ type: 'layout-shift', buffered: true })
  new PerformanceObserver((list) => {
    const entry = list.getEntries().at(-1)
    window.__lcp = entry && name(entry.element) + ' at ' + Math.round(entry.startTime) + ' ms'
  }).observe({ type: 'largest-contentful-paint', buffered: true })
`
/** Where every heading, text, link, control, drawing and image on the first screen is, and the rest of the record. */
const READ = `JSON.stringify({
  boxes: [...document.querySelectorAll('h1,h2,h3,p,a,button,svg[data-drawing],figure,img')]
    .map((element) => [element.tagName.toLowerCase(), element.getBoundingClientRect()])
    .filter(([, box]) => box.width && box.top < innerHeight)
    .map(([tag, box]) => tag + ' ' + [box.top, box.left, box.width, box.height].map(Math.round).join(',')),
  shifts: window.__shifts,
  lcp: window.__lcp,
  sideways: document.documentElement.scrollWidth > innerWidth,
  drawing: [...document.querySelectorAll('svg[data-drawing]')]
    .filter((svg) => svg.getBoundingClientRect().width > 0)
    .map((svg) => svg.dataset.drawing + (svg.dataset.layout ? '/' + svg.dataset.layout : ''))
    .join(' ') || null,
  overflowing: [...document.querySelectorAll('svg[data-drawing] [data-part]')]
    .filter((part) => part.getBoundingClientRect().width > 0 && part.querySelector('rect') && part.querySelector('text'))
    .filter((part) => {
      const room = part.querySelector('rect').getBBox()
      const words = part.querySelector('text').getBBox()
      return words.x < room.x || words.x + words.width > room.x + room.width
    })
    .map((part) => part.dataset.part),
  running: document.getAnimations().filter((animation) => animation.playState === 'running').length,
})`

/** Answers a paused cms.norav.dev request from Node, with CORS for the page's origin. The site only GETs from the CMS. */
async function answerFromCms(call, { requestId, request }) {
  try {
    const answer = await fetch(request.url)
    await call('Fetch.fulfillRequest', {
      requestId,
      responseCode: answer.status,
      responseHeaders: [
        { name: 'content-type', value: answer.headers.get('content-type') ?? 'application/json' },
        { name: 'access-control-allow-origin', value: origin },
      ],
      body: Buffer.from(await answer.arrayBuffer()).toString('base64'),
    })
  } catch {
    // The page may be gone by the time the CMS answers, and then there is no request left to fail.
    await call('Fetch.failRequest', { requestId, errorReason: 'Failed' }).catch(() => {})
  }
}

async function check(path, width, reduced) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const call = (method, params) => send(method, params, sessionId)
  const errors = []
  const chunks = new Map()
  let loaded
  const load = new Promise((resolve) => (loaded = resolve))
  const listen = ({ sessionId: from, method, params }) => {
    if (from !== sessionId) return
    if (method === 'Page.loadEventFired') loaded()
    if (method === 'Runtime.exceptionThrown') errors.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text)
    if (method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(params.type)) {
      errors.push(params.args.map((arg) => arg.value ?? arg.description).join(' '))
    }
    if (method === 'Log.entryAdded' && ['error', 'warning'].includes(params.entry.level)) errors.push(`${params.entry.text} ${params.entry.url ?? ''}`)
    if (method === 'Network.requestWillBeSent' && VISUAL_CHUNK.test(params.request.url)) {
      chunks.set(params.requestId, { name: params.request.url.split('/').pop(), arrived: false })
    }
    if (method === 'Network.loadingFinished' && chunks.has(params.requestId)) chunks.get(params.requestId).arrived = true
    if (method === 'Fetch.requestPaused') void answerFromCms(call, params)
  }
  listeners.add(listen)

  await Promise.all(['Page.enable', 'Runtime.enable', 'Network.enable', 'Log.enable'].map((method) => call(method)))
  await call('Fetch.enable', { patterns: [{ urlPattern: 'https://cms.norav.dev/*', requestStage: 'Request' }] })
  const phone = width < PHONE_WIDTH
  await call('Emulation.setDeviceMetricsOverride', { width, height: HEIGHT, deviceScaleFactor: 1, mobile: phone })
  await call('Emulation.setTouchEmulationEnabled', phone ? { enabled: true, maxTouchPoints: 5 } : { enabled: false })
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] })
  await call('Page.addScriptToEvaluateOnNewDocument', { source: OBSERVE })
  await call('Page.navigate', { url: origin + path })
  let timer
  const stalled = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${origin + path} at ${width} px fired no load event in ${LOAD_TIMEOUT_MS / 1000} s`)), LOAD_TIMEOUT_MS)
  })
  await Promise.race([load, stalled]).finally(() => clearTimeout(timer))

  const read = async () => JSON.parse((await call('Runtime.evaluate', { expression: READ, returnByValue: true })).result.value)
  await sleep(FIRST_READ_MS)
  const first = await read()
  const heldAtFirstRead = [...chunks.values()].filter((chunk) => !chunk.arrived).length
  await sleep(holdMs + PLAY_MS)
  // A label's fit is measured in the web font, not in the fallback it replaces.
  await call('Runtime.evaluate', { expression: 'document.fonts.ready.then(() => true)', awaitPromise: true })
  const last = await read()
  const name = `${path.replace(/\W+/g, '_')}${width}${reduced ? '-reduced' : ''}`
  const { data } = await call('Page.captureScreenshot', { format: 'png' })
  writeFileSync(join(out, `${name}.png`), Buffer.from(data, 'base64'))
  listeners.delete(listen)
  await send('Target.closeTarget', { targetId })

  const moved = first.boxes.filter((box, i) => box !== last.boxes[i])
  const problems = [
    ...(errors.length ? [`console: ${errors.join(' / ')}`] : []),
    ...(last.sideways ? ['scrolls sideways'] : []),
    ...(last.overflowing.length ? [`labels past their box: ${last.overflowing.join(' ')}`] : []),
    ...(moved.length || first.boxes.length !== last.boxes.length ? [`moved after the first read: ${moved.join(' ; ')}`] : []),
  ]
  const late = last.shifts.some((shift) => shift.at > FIRST_READ_MS)
  console.log(
    [
      `${problems.length ? 'FAIL' : 'ok  '} ${path} ${width}${reduced ? ' reduced' : ''}`,
      `lcp ${last.lcp}`,
      `shifts ${JSON.stringify(last.shifts.map((shift) => `${shift.value.toFixed(4)} at ${shift.at} ms ${shift.from}`))}${late ? ', some after the first read' : ''}`,
      `chunks ${[...chunks.values()].map((chunk) => chunk.name).join(' ') || 'none'}${holdMs ? `, held at the first read: ${heldAtFirstRead}` : ''}`,
      `drawing ${last.drawing ?? 'none shown'}, ${last.running} running`,
      ...problems,
    ].join(' | '),
  )
  return problems.length === 0
}

let passed = true
try {
  for (const path of paths) {
    for (const width of widths) {
      for (const reduced of [false, true]) {
        passed = (await check(path, width, reduced)) && passed
      }
    }
  }
} finally {
  socket.close()
  proxy?.close()
  const exited = new Promise((resolve) => browser.once('exit', resolve))
  browser.kill()
  await exited
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
}
console.log(`Screenshots in ${out}`)
process.exit(passed ? 0 : 1)
