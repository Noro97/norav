// =============================================================================
// Prints docs/cv/cv.html to public/Norayr_Avetisyan_CV.pdf with the system
// Chrome. It refuses a CV that runs past one A4 page or shows a phone number
// (D16), so a longer role or a stray contact line fails here, not in a reader's
// hands. `npm run cv:build`.
// =============================================================================
import { writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { launchChrome } from './devtools.mjs'

const source = fileURLToPath(new URL('../docs/cv/cv.html', import.meta.url))
const target = fileURLToPath(new URL('../public/Norayr_Avetisyan_CV.pdf', import.meta.url))
// 297 mm at the 96 px to the inch CSS uses.
const PAGE_HEIGHT_PX = (297 / 25.4) * 96
// A number with a country code, an area code in brackets, or digits in groups of
// three and two to four. A year range such as 2021 - 2024 is none of these.
const PHONE = /\+\d[\d ().-]{7,}\d|\(\d{2,4}\)\s?\d|\b\d{3}[ .-]\d{2,3}[ .-]\d{2,4}\b/
const LOAD_TIMEOUT_MS = 15_000

const chrome = await launchChrome()
try {
  const { targetId } = await chrome.send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await chrome.send('Target.attachToTarget', { targetId, flatten: true })
  const loaded = new Promise((resolve) =>
    chrome.listeners.add((message) => {
      if (message.sessionId === sessionId && message.method === 'Page.loadEventFired') resolve()
    }),
  )
  await chrome.send('Page.enable', {}, sessionId)
  const navigation = await chrome.send('Page.navigate', { url: pathToFileURL(source).href }, sessionId)
  if (navigation.errorText) throw new Error(`Chrome could not open ${source}: ${navigation.errorText}`)
  let timer
  const timedOut = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${source} did not finish loading in ${LOAD_TIMEOUT_MS / 1000} s`)), LOAD_TIMEOUT_MS)
  })
  await Promise.race([loaded, timedOut]).finally(() => clearTimeout(timer))

  const { result } = await chrome.send(
    'Runtime.evaluate',
    {
      expression: `document.fonts.ready.then(() => JSON.stringify({
        bottom: Math.max(...[...document.body.children].map((element) => element.getBoundingClientRect().bottom)),
        fonts: [...document.fonts].filter((font) => font.status === 'loaded').length,
        text: document.body.innerText,
      }))`,
      awaitPromise: true,
      returnByValue: true,
    },
    sessionId,
  )
  const page = JSON.parse(result.value)
  if (page.fonts < 3) throw new Error(`Inter did not load (${page.fonts} faces). Run npm ci first.`)
  if (page.bottom > PAGE_HEIGHT_PX) {
    throw new Error(`The CV runs ${Math.ceil(page.bottom - PAGE_HEIGHT_PX)} px past one A4 page. Cut a line.`)
  }
  const phone = page.text.match(PHONE)
  if (phone) throw new Error(`The CV shows what looks like a phone number: "${phone[0]}". D16 keeps it off.`)

  const { data } = await chrome.send(
    'Page.printToPDF',
    { preferCSSPageSize: true, printBackground: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 },
    sessionId,
  )
  const pdf = Buffer.from(data, 'base64')
  // The layout can fit to the pixel and Chrome still start a blank second page.
  const pages = Number(pdf.toString('latin1').match(/\/Type\s*\/Pages\b[^>]*?\/Count (\d+)/)?.[1] ?? NaN)
  if (pages !== 1) throw new Error(`The PDF has ${pages} pages, not one.`)
  writeFileSync(target, pdf)
  process.stdout.write(`Wrote ${target}, ${Math.round(PAGE_HEIGHT_PX - page.bottom)} px to spare on the page.\n`)
} finally {
  await chrome.close()
}
