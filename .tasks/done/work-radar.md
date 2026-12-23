# /work opens with a radar, 2026-12-19

The owner asked for React Bits' Radar in place of the tilted Nova Prism screenshot beside "Five projects, four demos.", and for that screenshot's hover on the project cards.

- **`src/gl/radar/`** is the component's shaders, contacts and bloom at its defaults, in the site's green, with its licence (MIT + Commons Clause) beside it. No new dependency: 6.6 KB gzip, fetched after the page has loaded.
- **The still scope** is in the HTML and draws its rings in. It is what shows without WebGL, under reduced motion, or where the frames don't hold.
- **The cards' screenshots** stand turned into the page from 1024 px and face the reader under the pointer, on `/work` and on the home page.
- **The CMS:** the work intro lost its picture and alt text, which nothing draws. The published rows still carry them, and publishing drops them.
- `nova-prism/trading-v1.webp` stays for now: the published work intro still names it until the next release.

**2026-12-23.** The owner saw it cut off at the bottom of a 1425×704 window, where it was 589 px. Its largest size now follows the screen's height from 1024 px (`radar-scope.css`): 504 px there, 440 at 1024×640, 608 as before from 900 px of height. Under 525 px of height it stops at 20rem and runs past the edge. A phone is as it was.
