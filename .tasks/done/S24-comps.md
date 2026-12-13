# S24: Three comps

**Status:** done, 2026-12-13. The owner picked B, "Night portrait"
**Origin:** `docs/plan/prompts/S24-comps.md`, Milestone 4 (`docs/plan/milestone-4.md`)
**Branch:** `claude/s24-comps`, commit `736fb87`, draft PR #198, closed unmerged. Only the pick and its token values crossed over, in the docs PR from `main` that moved this file. S25 deletes the branch when it closes, and PR #198 keeps the commit readable.

## What's being done

Three first screens of the home page, in three directions that differ in layout and type, one of them light, as static pages at `public/comps/{a,b,c}/index.html` with one stylesheet each. Each carries the whole business card from "The home page as a business card", with the published English copy and the Russian hero, a type specimen, the swatches with their contrast ratios, and a note on the LCP.

## How it's verified

- Each comp at 1440, 1024, 375 and 320 px, in English and with the Russian hero (`?lang=ru`), on `site-built`, full-page screenshots in headless Chrome, with no sideways scroll and an empty console.
- The LCP element of each comp read from `PerformanceObserver` at 412 × 823 (Lighthouse's phone) and 1440 × 900.
- Contrast ratios computed from the hex values (WCAG 2.x relative luminance), printed on each comp's swatches.

## The three directions

Facts on every comp come from `src/content/snapshot.{en,ru}.json` (published version 40) and `docs/plan/facts.md`. No new claims. The audit's anti-reference, "a mono label, a huge black heading, hairline rows", appears on none of them: no eyebrow or kicker above a heading, no rows split by rules, mono only for data and the terminal.

Reading `impeccable`'s `new-work-world.md`, the prompt's three starting points each sit next to one of the looks generated sites cluster around: a light editorial page next to cream, italic serif and tracked labels; a dark tool-like page led by mono next to near-black with one neon accent, and next to today's site; a bold colour field next to flat ink, black boxes and condensed type. So each direction below keeps its starting point's brief (light, dark, colour field) but takes its world from the subject: how a hiring manager reads, the photo the site already has, and the city the owner works from.

### A · Index (light)

- **Scene.** A hiring manager at a desk in daylight, comparing candidates in open tabs and deciding quickly which to keep. Daylight asks for a light page that reads like a well-set document.
- **Idea.** The system under the interface, shown as order rather than decoration: a Swiss-style specification. Every element hangs from a 12-column grid. The name is the masthead, set across the full measure. The four numbers are one sentence, not a row of tiles.
- **Palette** (Restrained: cool paper, blue-black ink, one cobalt for every action):

  | Role | Hex | On | Ratio |
  | --- | --- | --- | --- |
  | Ink | `#0E1422` | paper `#F3F4F6` | 16.71 |
  | Secondary ink | `#4B5466` | paper / white / tint | 6.92 / 7.61 / 6.14 |
  | Cobalt (links, primary button, focus) | `#1D3FD1` | paper / white | 7.11 / 7.82 |
  | White on cobalt (button label) | `#FFFFFF` | `#1D3FD1` | 7.82 |
  | Open-to-work green | `#157A3E` | paper | 4.91 |
  | Tint (panels) | `#E3E7F0` | ink on it | 14.85 |

- **Faces.** Onest (SIL OFL 1.1, variable 100–900, Latin and Cyrillic) for everything, at 400, 500 and 700, tabular figures in the numbers. JetBrains Mono (SIL OFL 1.1, already shipped) only inside the terminal.
- **Layout rule.** 12 columns, 24 px gutters, asymmetric: text hangs from column 1 or column 5, nothing is centred. A 4 px spacing scale with two section intervals. No box around a group unless the whole box is a link.
- **Photo.** A tall plate on columns 10–12 of the hero, top-aligned to the H1, `fetchpriority="low"`: the masthead is the LCP. On a tablet the copy takes 8 columns and the photo 4. On a phone it is a plate on the last 4 of 12 columns under the buttons, below the first screen, 113 × 150 at 412 px (17,041 px² against the H1's 24,750).
- **Screenshot.** Nova Prism's trading screen at 8 columns on a cobalt-tinted plate, the case text on the other 4.

### B · Night portrait (dark)

- **Scene.** A tech lead at the end of the day, dark mode on, reading the work closely. The page continues the photo's own darkness.
- **Idea.** The photo isn't placed on the page: the page is the photo's background. The ground is the photo's own `#0F131E`, sampled from its edges, so the portrait stands in the page with no frame, and the name sits beside the face like a film's title card.
- **Palette** (Restrained: graphite-blue ground, one warm coral taken from the photo's rim light for actions, nothing glows):

  | Role | Hex | On | Ratio |
  | --- | --- | --- | --- |
  | Ink | `#F1EEE8` | ground `#0F131E` / raised `#171C2A` | 16.02 / 14.67 |
  | Secondary ink | `#A7ABB8` | ground / raised | 8.09 / 7.41 |
  | Coral (actions) | `#FF6A4D` | ground / raised | 6.55 / 6.00 |
  | Ground on coral (button label, contact band) | `#0F131E` | `#FF6A4D` | 6.55 |
  | Open-to-work dot | `#6FD08C` | ground | 9.78 |

- **Faces.** Sofia Sans Extra Condensed (SIL OFL 1.1, Lettersoup, variable 1–1000, Latin, Cyrillic, Greek) for the name and headings; Sofia Sans, the same superfamily, for text; JetBrains Mono for data only: dates, sources, the stack, the terminal.
- **Layout rule.** Layered and full-bleed: the photo bleeds off the right and top edges, the text overlaps its dark edge, and bands of image alternate with narrow text columns (at most 60 ch). Depth comes from overlap, not shadows.
- **Photo.** On a desktop, the right half of the first screen (at most 760 px), bleeding to the viewport's edge and fading into the ground on its left and bottom edges: it is the LCP there. On a phone, a plate in a 33% column beside the role and status, 122 × 163 at 412 px (19,962 px² against the H1's 27,083).
- **Screenshot.** Nova Prism's landing page as a wide band at the content width, the case text on a raised panel overlapping its lower edge.

### C · Tuff (colour field)

- **Scene.** A recruiter on a phone between calls, thumbing through twenty profiles. Something has to stop the thumb and say who in one glance, in daylight.
- **Idea.** Yerevan, where the owner works from (facts: location), is built from rose volcanic tuff, and Armenian buildings carry their lettering cut into that stone. The whole page is the stone. Type is cut into it big enough to read at arm's length, and the photo sits in the line of the name like a word.
- **Palette** (Drenched: the surface is the colour, basalt for ink, buttons, the roles slab and the terminal):

  | Role | Hex | On | Ratio |
  | --- | --- | --- | --- |
  | Basalt ink | `#1B1615` | tuff `#DE9A83` / pale tuff `#F3DCD1` | 7.73 / 13.62 |
  | Secondary ink | `#4A2E27` | tuff / pale tuff | 5.29 / 9.33 |
  | Pale tuff on basalt (buttons, terminal) | `#F3DCD1` | `#1B1615` | 13.62 |
  | Tuff on basalt | `#DE9A83` | `#1B1615` | 7.73 |
  | Dust (text on the basalt slab) | `#D9BFB4` | `#1B1615` | 10.29 |
  | Deep tuff (large type and fields only) | `#B9634C` | basalt on it | 4.22, large text only |

- **Faces.** Geologica (SIL OFL 1.1, Monokrom, variable weight 100–900 with sharpness and cursive axes, Latin, Cyrillic, Greek): 800–900 with full sharpness for display, so the corners read as cut; 400 with no sharpness for text. JetBrains Mono for the terminal.
- **Layout rule.** One wide column of oversized type that runs to the edges, each section a poster: one statement, one supporting line, one action. No grid of cards. The name at 14.5 vw, capped at 14.5 rem; from 1024 px its second line is set right and the H1 and the actions share the row under it.
- **Photo.** Inline in the name, 0.8 em tall, so it scales with the type and always stays smaller than the H1: 43 × 58 at 412 px (2,507 px² against the H1's 39,356). The name's second line is the LCP on a desktop.
- **Screenshot.** norav.dev's CMS editor set in a basalt frame across the full width, the caption cut into the stone under it.

## Not built in the comps

- Motion. Nothing moves but a 160–200 ms hover on links and buttons. Each section's one idea (D5) is chosen with the session that builds it, S27 to S29.
- The live demos: one line links to `/work`, as D4 says the home page will.
- The time in Yerevan is computed by a few lines of script, as the contact block does today.

## What the checks showed

Run on `site-built` (`dist/comps` synced from `public/comps`), headless Chrome, 2026-12-13. A code review (ecc:code-reviewer) then found two focus rings drawn in the colour of their ground (B's contact band, C's roles slab), a wrong photo size in C's note and some Russian-mode labels; all fixed before the screenshots.

- 24 views (3 comps × 1440, 1024, 375, 320 × English, Russian): no sideways scroll, no console error or warning, no failed request.
- LCP element: A, the masthead name at 1440 and 1024, the lede or H1 on a phone. B, the photo at 1440 and 1024, the lede or H1 on a phone (the name at 320 in Russian). C, the name's second line at 1440 and 1024, the lede or H1 on a phone. On every phone the photo is smaller than the H1's box.
- The nav fits one row at 375 px in English; in Russian, and at 320 px in both, the links wrap as one row under the name. S26 designs the phone nav.
- Fonts are `font-display: swap` with no metric-matched fallback. The comps don't measure a held font: S27 owns the fallback faces and the shift.
- Screenshots: `public/comps/shots/` on `claude/s24-comps` (commit `736fb87`). `sheet-{en,ru}.webp` sets the three side by side at 1440 and 375; `{a,b,c}-{1440,1024,375,320}-{en,ru}-first.webp` are the first screens and `{a,b,c}-{1440,375}-en-full.webp` the full pages.

## The pick

The owner answered one grilling round on 2026-12-13 with "yes, all three" to the recommendations:

1. **Comp B, "Night portrait"** becomes D5. It works best as a business card: the face is the page's strongest material and here the page is its background. On a phone the LCP stays text and the photo is smaller than the H1; on a desktop the photo is the LCP, so S27 needs `srcset` sizes. A was tidy but closest to "safe grey with one accent"; C had the most character but kept the face the size of a word.
2. **From A, the four numbers as one sentence,** each source beside its number. B's row of four large figures sits close to the hero-metric template `impeccable` warns against. Nothing else crosses over.
3. **B's faces:** Sofia Sans Extra Condensed for the name and headings, Sofia Sans for text, JetBrains Mono for data and the terminal. All SIL OFL 1.1, self-hosted, replacing Inter and Inter Tight.

D5 holds the palette and faces, and `prompts/S25-tokens-and-type.md` holds the token values and what `deriveThemeTokens` has to change: as it stands it would put white on coral buttons, 2.83:1.
