// Draws NexusRoute's map at rest into the picture its blueprint shows while the map's code
// loads, so a phone's first screen paints a picture that needs no code (S22's follow-up).
//
//   node scripts/map-picture.mjs [--base http://localhost:4173]
//
// It opens /demos/nexusroute/ on the built site (`site-built`) in the system Chrome at a
// phone's width, waits for every tile and for every animation that ends to end (the live
// dots pulse for ever), hides the label the blueprint draws itself, and writes the map's
// box, attribution included, as a WebP.
import { writeFileSync } from 'node:fs'
import { launchChrome } from './devtools.mjs'

const OUT = 'public/assets/demos/nexusroute-map-v2.webp'
const MAX_BYTES = 40_000
const base = process.argv.includes('--base') ? process.argv[process.argv.indexOf('--base') + 1] : 'http://localhost:4173'

const settled = `(() => {
  const map = document.querySelector('.logistics-map .leaflet-container')
  const tiles = map ? [...map.querySelectorAll('img.leaflet-tile')] : []
  return Boolean(map) && tiles.length > 0 && tiles.every((tile) => tile.complete && tile.classList.contains('leaflet-tile-loaded'))
    && !document.querySelector('[data-demo="logistics"] > [aria-hidden="true"]')
    && document.getAnimations().every((animation) => animation.playState === 'finished' || animation.effect?.getTiming().iterations === Infinity)
})()`

const { send, close } = await launchChrome()
try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const run = async (expression) => (await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId)).result.value
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 900, deviceScaleFactor: 2, mobile: true }, sessionId)
  const { errorText } = await send('Page.navigate', { url: new URL('/demos/nexusroute/', base).href }, sessionId)
  if (errorText) throw new Error(`Could not open ${base}: ${errorText}`)

  const deadline = Date.now() + 30_000
  while (!(await run(settled))) {
    if (Date.now() > deadline) throw new Error('The map never settled: no tiles, or the demo kept moving')
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  await new Promise((resolve) => setTimeout(resolve, 500))
  const box = await run(`(() => {
    document.querySelector('.logistics-map > .case-study-pill').style.visibility = 'hidden'
    // The live dots pulse for ever; the picture holds them at rest, as reduced motion would.
    document.head.append(Object.assign(document.createElement('style'), { textContent: '* { animation: none !important }' }))
    const { x, y, width, height } = document.querySelector('.logistics-map .leaflet-container').getBoundingClientRect()
    return { x: x + scrollX, y: y + scrollY, width, height }
  })()`)
  await new Promise((resolve) => setTimeout(resolve, 100))
  const { data } = await send('Page.captureScreenshot', { format: 'webp', quality: 70, clip: { ...box, scale: 1 }, captureBeyondViewport: true }, sessionId)
  const picture = Buffer.from(data, 'base64')
  if (picture.length > MAX_BYTES) throw new Error(`${picture.length} bytes, over ${MAX_BYTES}: lower the quality`)
  writeFileSync(OUT, picture)
  console.log(`[map] ${OUT}: ${picture.length} bytes`)
} finally {
  await close()
}
