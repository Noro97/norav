#!/usr/bin/env node
// `npm run record:demos`: records each live demo as a reader uses it, for its row in the work
// index. The system Chrome loads the demo from the built site, the script does what a reader
// would, with real mouse and key events, and Chrome's screencast keeps every frame it paints.
// ffmpeg cuts the widget out at 16:10 and writes a WebM, an MP4 and a WebP poster of the clip's
// first frame, each within CLIP.maxBytes, raising the compression until it fits.
//
//   npm run record:demos -- [--base http://localhost:4173] [--only nexusroute,omnigrid]
//                           [--out public/assets/work] [--chrome PATH] [--ffmpeg PATH]
//
// Serve the build with `site-built` from .claude/launch.json first. A new take of a demo gets a
// new version in its file names, so a browser that cached the old one fetches the new.
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { launchChrome } from './devtools.mjs'
import { CLIP, concatList, encodeArgs, frameBox, posterArgs } from './recording.mjs'

const args = Object.fromEntries(
  process.argv.slice(2).flatMap((arg, i, all) => (arg.startsWith('--') ? [[arg.slice(2), all[i + 1]]] : [])),
)
const base = args.base ?? 'http://localhost:4173'
const out = args.out ?? 'public/assets/work'
const ffmpeg = args.ffmpeg ?? 'ffmpeg'
const only = args.only?.split(',')

const VERSION = 'v1'
const VIEWPORT = { width: 1280, height: 900 }
/** Where the frame's top is scrolled to: below the fixed header. */
const BELOW_HEADER = 96
/** How long a demo settles before the recording starts: a widget mounts once it's on screen, and the map fetches its tiles. */
const SETTLE_MS = 3500
/** How far, and how often, the page is scrolled down to find a widget that mounts only on screen. */
const SEARCH = { step: 400, waitMs: 700, tries: 8 }
/** The pause between two keys typed, about a quick typist's. */
const KEY_GAP_MS = 110
/** Each format's compression, tried in turn until the file fits. */
const CRF = { webm: [36, 40, 44, 48, 52], mp4: [28, 31, 34, 37, 40] }

/**
 * Each demo: what the clip frames, as the boxes of the first element each target finds joined,
 * and what a reader does, each step `at` ms after the recording starts. A target is a selector,
 * with `text` its words start with when several match, or `nth` to take another than the first.
 * `viewport` replaces the usual window when a widget frames better in another.
 */
const DEMOS = [
  {
    slug: 'nexusroute',
    frame: [{ selector: '.logistics-map' }],
    steps: [{ at: 600, click: { selector: 'button', text: 'Run Stress Test' } }],
  },
  {
    slug: 'omnigrid',
    frame: [{ selector: 'input[placeholder]' }, { selector: '[class*="overflow-y-auto"] .cursor-pointer', nth: 8 }],
    steps: [
      { at: 500, click: { selector: 'input[placeholder]' } },
      { at: 700, type: 'Busan' },
      { at: 2600, click: { selector: '.type-label', text: 'Status' } },
      { at: 3800, click: { selector: '.type-label', text: 'Status' } },
    ],
  },
  {
    slug: 'filtergraph',
    frame: [
      { selector: '.case-study-card', text: 'Filter Dependency Graph' },
      { selector: 'button', text: 'Sports' },
      { selector: 'main .grid .case-study-card', nth: 2 },
    ],
    steps: [
      { at: 500, click: { selector: 'button', text: 'Clothing' } },
      { at: 1600, click: { selector: 'button', text: 'Sports' } },
      { at: 2800, click: { selector: 'button', text: 'Clothing' } },
      { at: 3900, click: { selector: 'button', text: 'Home' } },
    ],
  },
  {
    slug: 'merchforge',
    // Narrower, so its two-column card is about 16:10 and the frame holds the card alone.
    viewport: { width: 1100, height: 900 },
    frame: [{ selector: '.case-study-card.grid' }],
    steps: [
      { at: 500, click: { selector: 'button', text: 'Mug' } },
      { at: 1600, click: { selector: '[aria-labelledby$="-color"] button', nth: 2 } },
      { at: 2700, click: { selector: 'button[role="switch"]' } },
      { at: 3700, click: { selector: 'button', text: 'Hoodie' } },
    ],
  },
]

/** Runs in the page: the box of the element a target finds, in the viewport's pixels. */
const FIND = `(target) => {
  const found = [...document.querySelectorAll(target.selector)]
    .filter((element) => !target.text || element.textContent.trim().startsWith(target.text))[target.nth ?? 0]
  if (!found) return null
  const box = found.getBoundingClientRect()
  return { x: box.x, y: box.y, width: box.width, height: box.height }
}`

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function run(command, commandArgs) {
  const result = spawnSync(command, commandArgs, { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`${command} ${commandArgs.join(' ')}\n${result.stderr || result.error}`)
}

async function record(chrome, demo, scratch) {
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true })
  const call = (method, params) => chrome.send(method, params, sessionId)
  const find = async (target) => {
    const { result } = await call('Runtime.evaluate', { expression: `(${FIND})(${JSON.stringify(target)})`, returnByValue: true })
    if (!result.value) throw new Error(`${demo.slug}: nothing matches ${JSON.stringify(target)}`)
    return result.value
  }
  const joined = async (targets) => {
    const boxes = await Promise.all(targets.map(find))
    const left = Math.min(...boxes.map((box) => box.x))
    const top = Math.min(...boxes.map((box) => box.y))
    const right = Math.max(...boxes.map((box) => box.x + box.width))
    const bottom = Math.max(...boxes.map((box) => box.y + box.height))
    return { x: left, y: top, width: right - left, height: bottom - top }
  }

  let loaded
  const load = new Promise((resolve) => (loaded = resolve))
  const frames = []
  const listen = ({ sessionId: from, method, params }) => {
    if (from !== sessionId) return
    if (method === 'Page.loadEventFired') loaded()
    if (method === 'Page.screencastFrame') {
      const file = join(scratch, `${demo.slug}-${String(frames.length).padStart(4, '0')}.jpg`)
      writeFileSync(file, Buffer.from(params.data, 'base64'))
      frames.push({ file, at: params.metadata.timestamp })
      // The page can close while an ack is on its way; the recording is over by then.
      call('Page.screencastFrameAck', { sessionId: params.sessionId }).catch(() => {})
    }
  }
  chrome.listeners.add(listen)
  await call('Page.enable')
  const viewport = demo.viewport ?? VIEWPORT
  await call('Emulation.setDeviceMetricsOverride', { ...viewport, deviceScaleFactor: 1, mobile: false })
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
  await call('Page.navigate', { url: `${base}/demos/${demo.slug}` })
  await load

  // A demo mounts its widget once it's on screen, so the page is scrolled down until the frame's
  // elements are there, then the frame's top is brought under the header.
  const evaluate = async (expression) => (await call('Runtime.evaluate', { expression, returnByValue: true })).result.value
  await evaluate("document.documentElement.style.scrollBehavior = 'auto'")
  let found = await joined(demo.frame).catch(() => null)
  for (let tries = 0; !found && tries < SEARCH.tries; tries += 1) {
    await evaluate(`scrollBy(0, ${SEARCH.step})`)
    await sleep(SEARCH.waitMs)
    found = await joined(demo.frame).catch(() => null)
  }
  if (!found) throw new Error(`${demo.slug}: the frame's elements never appeared`)
  await evaluate(`scrollBy(0, ${found.y - BELOW_HEADER})`)
  await sleep(SETTLE_MS)
  // The frame stays below the site's fixed header, so the clip never shows the navigation.
  const header = await evaluate(`Math.ceil(document.querySelector('header[data-surface="chrome"]')?.getBoundingClientRect().bottom ?? 0)`)
  const box = frameBox(await joined(demo.frame), { ...viewport, top: header })

  const click = async (target) => {
    const at = await find(target)
    const x = at.x + at.width / 2
    const y = at.y + at.height / 2
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
  }
  const type = async (text) => {
    for (const key of text) {
      await call('Input.dispatchKeyEvent', { type: 'keyDown', text: key, key })
      await call('Input.dispatchKeyEvent', { type: 'keyUp', key })
      await sleep(KEY_GAP_MS)
    }
  }

  await call('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 })
  const started = Date.now()
  for (const step of demo.steps) {
    await sleep(Math.max(step.at - (Date.now() - started), 0))
    if (step.click) await click(step.click)
    if (step.type) await type(step.type)
  }
  await sleep(Math.max(CLIP.seconds * 1000 - (Date.now() - started), 0))
  await call('Page.stopScreencast')
  chrome.listeners.delete(listen)
  await chrome.send('Target.closeTarget', { targetId })
  if (frames.length === 0) throw new Error(`${demo.slug}: Chrome sent no frames`)
  const first = Math.min(...frames.map((frame) => frame.at))
  return { frames, box, end: first + CLIP.seconds }
}

/**
 * Encodes one format at the least compression that fits, in the scratch folder,
 * so a take that never fits leaves the committed clip as it was.
 */
function encode(list, box, format, scratch) {
  const file = join(scratch, `${list.slug}-${VERSION}.${format}`)
  for (const crf of CRF[format]) {
    run(ffmpeg, encodeArgs({ list: list.path, box, out: file, format, crf }))
    const bytes = statSync(file).size
    if (bytes <= CLIP.maxBytes) return { file, bytes, crf }
  }
  throw new Error(`${basename(file)} is still over ${CLIP.maxBytes} bytes at the most compression tried`)
}

const unknown = (only ?? []).filter((slug) => !DEMOS.some((demo) => demo.slug === slug))
if (unknown.length) throw new Error(`No demo called ${unknown.join(', ')}: the demos are ${DEMOS.map((demo) => demo.slug).join(', ')}`)

mkdirSync(out, { recursive: true })
const scratch = mkdtempSync(join(tmpdir(), 'record-demos-'))
let chrome
try {
  chrome = await launchChrome(args.chrome)
  for (const demo of DEMOS.filter((each) => !only || only.includes(each.slug))) {
    const { frames, box, end } = await record(chrome, demo, scratch)
    const list = { slug: demo.slug, path: join(scratch, `${demo.slug}.txt`) }
    writeFileSync(list.path, concatList(frames, end))
    const encoded = ['webm', 'mp4'].map((format) => encode(list, box, format, scratch))
    const poster = join(scratch, `${demo.slug}-${VERSION}.webp`)
    run(ffmpeg, posterArgs(encoded[1].file, poster))
    // Only a take that fits in every format replaces what is committed.
    for (const file of [...encoded.map((each) => each.file), poster]) copyFileSync(file, join(out, basename(file)))
    console.log(
      [
        `${demo.slug}: ${frames.length} frames, cut at ${box.width}x${box.height}+${box.x}+${box.y}`,
        ...encoded.map(({ file, bytes, crf }) => `${join(out, basename(file))} ${(bytes / 1000).toFixed(0)} KB at crf ${crf}`),
        `${join(out, basename(poster))} ${(statSync(poster).size / 1000).toFixed(0)} KB`,
      ].join(' | '),
    )
  }
} finally {
  await chrome?.close()
  rmSync(scratch, { recursive: true, force: true })
}
