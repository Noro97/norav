# Design system

Three colour roles, one type scale, and a lint rule that says so. Everything a
component on this site paints or sets type with is a name from this page.

The system lives in one file: `packages/design-tokens/tokens.json`, the source
of truth for every colour, type size, spacing step, breakpoint, radius and
motion duration and curve, and
the responsive variants of the ones that change with the viewport. `npm run
tokens` generates `tokens.css` (which `src/index.css` imports) and a
TypeScript module from it; a test keeps the three in step. `eslint.config.js`
keeps components inside it. [The package README](../packages/design-tokens/README.md)
is the developer reference — names, and how to read a token from a class, from
CSS and from code. `packages/content-schema/src/theme.ts` is where the CMS
derives the palette the tokens alias — see
[How a colour reaches the screen](#how-a-colour-reaches-the-screen).

## Colour

D5's palette is comp B's, "Night portrait": a warm off-white on the photo's own
dark ground, coral for actions and nothing else, green for the open-to-work dot.
Nothing glows. These are the values the CMS derives from the three colours the
owner saves, and the values the tokens fall back to.

### The three roles

| Role | Token | Default | What it is for |
| --- | --- | --- | --- |
| **Primary** | `primary-{50…900}`, `primary-fg` | coral `#FF6A4D` at 500 (the CMS accent), 6.55:1 on the ground | Actions: the primary button, a link that does something, the focus ring, the active nav item. D5 keeps it off decoration, so no glow, no tinted card, no coloured word in a heading, and no chosen option: a chosen chip, size, page or sort is drawn in the ink (`CHOSEN` in `src/components/ui/selection.ts`). Since S31 the demos use it only for their own action, a link and the focus ring. |
| **Secondary** | `secondary-{50…900}` | green `#6FD08C` at 500 (the CMS second accent), 9.78:1 | The open-to-work dot, and a live state in a widget: the step a demo is running, a run that passed. Also the *categorical* colour: a tag, a chart series, a node type, a syntax token, where the old code reached for a random Tailwind hue. A number is not a state: counts, prices and totals are in the ink. |
| **Tertiary** | `tertiary-bg` · `tertiary-card` · `tertiary-raised` · `tertiary-fg` · `tertiary-muted` · `tertiary-line` · `tertiary-line-soft` · `tertiary-ink` · `tertiary-shade` | derived from the CMS background, `#0F131E` | The neutral role: every surface, every hairline, every tone of text that is not an accent, every disabled state. Named by what it is for, not by a step, because the same name is light on a dark theme and dark on a light one. |

Each accent role is a ten-step scale, 500 being the colour the owner typed in
the CMS and the rest a ramp derived from it. Steps to reach for:

| Step | Use |
| --- | --- |
| 300 | a light tint of the accent on text: a number, a highlighted token |
| 400 | accent text and icons on dark surfaces (coral's reads 9.23:1 on the ground) |
| 500 | fills, borders, the focus ring: the accent itself |
| 700–900 | deep tints behind content (`from-primary-900/40`) |

`primary-fg` is the label on a coral fill: the ground's own colour, 6.55:1,
because white on coral reads 2.8. A button's coral face is lit from above, and the
label reads 7.2 at its top and 5.4 at its foot. Under the pointer the face
brightens, which only helps a dark label.

The tertiary names, from back to front:

| Token | Default (dark) | Use |
| --- | --- | --- |
| `tertiary-bg` | `#0F131E` | the page: the portrait's own background, so the photo stands in it with no frame |
| `tertiary-card` | `#111521` | a card on it, a step up, and the well a picture or a schematic sits in: a schematic's nodes are `tertiary-raised`, so they stand a step above it. Black wells, right on the old near-black ground, read as holes in this one |
| `tertiary-raised` | `#171C2A` | a panel: a case study's, the terminal |
| `tertiary-line` | 8 % ink | hairline borders |
| `tertiary-line-soft` | 6 % ink | input borders, dividers inside a card |
| `tertiary-fg` | `#F1EEE8` | body text, 16.02:1 |
| `tertiary-muted` | `#A7ABB8` | secondary text, 8.09:1 |
| `tertiary-ink` | `#F1EEE8` | **the pole**, a warm off-white rather than `#fff`. Every neutral alpha is mixed from it: `text-tertiary-ink/55` is the commonest text tone (5.5:1), `bg-tertiary-ink/[0.03]` a surface tint, `border-tertiary-ink/10` a hairline. `/50` is the faintest that reads, 4.7:1; below it is decoration only. On a light theme the same classes mix from black. |
| `tertiary-shade` | `#000000` | the other pole, and it does not flip: modal scrims, code panels, anything that must be dark on any theme. |

### Status — the one set outside the roles

| Token | Value | Use |
| --- | --- | --- |
| `status-success` | `#22c55e` | delivered, verified, in stock, available, done |
| `status-warning` | `#eab308` | pending, running, low stock, stale |
| `status-danger` | `#ef4444` | delayed, out of stock, failed |
| `status-info` | `#38bdf8` | in transit, informational |

These carry meaning, not brand: a delayed shipment is red whatever accent the
owner chose. They are for **state a reader has to read correctly** and for
nothing else. A window-chrome dot, a category tint, a diagram node, a syntax
token, a star icon: none of these is a state, and all of them are roles.

> Status is kept as a deliberate, fenced exception because collapsing it into
> the roles would make a shipment table lie: "Delayed" in the brand colour
> reads as emphasis, not as a problem. Four tokens, one job, never decoration.

### What is not a colour

Two kinds of hex are allowed to remain in a component, each behind an
`eslint-disable` comment that says why:

- **Third-party brand marks**: GitHub, LinkedIn and Telegram icons in their
  own colours, the "open in Telegram" button. `AboutHero.tsx`, `ProofWidget.tsx`.
- **Content**: the five garment colours a product comes in. `AIMerchWidget.tsx`.

The stylesheet has two of its own: the white and the blue in the buttons' chrome
(`.metal` in `src/index.css`), which are the metal's, as it splits light. The
rest of its bands are mixed from the roles.

A `readToken('--color-…', '#fallback')` call is not a hex in a component: the
fallback is the token's own default, for the one render before the DOM exists.
The favicon, `public/norav-logo.svg`, is artwork and keeps the colours it was
drawn in.

### How a colour reaches the screen

```
CMS: accent, secondary, background
        │  deriveThemeTokens()  (packages/content-schema/src/theme.ts), at publish
        ▼
physical palette on :root      --color-crimson-*  --color-cyan-*  --color-background
                               --color-card  --color-foreground  --color-ink  …
        │  @theme inline        (src/index.css)
        ▼
semantic roles                 primary-*  secondary-*  tertiary-*  status-*
        │  Tailwind
        ▼
utilities in components        bg-primary-500/10  text-tertiary-ink/40  …
```

The physical names are an implementation detail. A snapshot published last
year carries them, so they cannot change, which is why `crimson-*` holds the
coral and `cyan-*` the green, and **no component uses them**. The roles are
`@theme inline` aliases onto them, so a theme change in the CMS repaints every
role without a component knowing. Tailwind's own palette is removed with
`--color-*: initial`: `bg-emerald-500` and `text-white` do not compile here.

On a dark ground the derivation gives comp B's table from any three colours.
The ink is fixed at `#F1EEE8`. The secondary ink takes the ground's hue at a
third of its saturation and 69 % lightness. The card and the raised panel lift
the ground by 0.8 and 3.9 points of lightness, and hairlines are 8 % and 6 %
ink. The label on an accent fill is whichever of white and the ground reads
better on it: the ground on coral (6.55), white on the green of 0038 (4.77).
`packages/content-schema/src/__tests__/theme.test.ts` checks the table for the
pick's colours and for today's, and that every text tone clears 4.5:1 on the
ground and on the raised panel. A light ground keeps the near-black ink and the surfaces it had.

## Typography

### Families

| Utility | Token | Face | For |
| --- | --- | --- | --- |
| `font-display` | `--font-display` | Sofia Sans Extra Condensed | the name, headings, company names |
| `font-sans` | `--font-sans` | Sofia Sans | text and UI, the default on `body` |
| `font-mono` | `--font-mono` | JetBrains Mono | data and the terminal only: numbers, code, labels, anything tabular |

All three are SIL OFL 1.1 and self-hosted. The two Sofias are variable fonts
from `@fontsource-variable`, one file per script holding every weight: about
40 KB of Latin each, and 25 KB of Cyrillic that a page fetches only where it
draws Cyrillic. `src/styles/fonts.css` declares them by hand, and its header
says why. An English page draws one Russian word, the footer's link to Russian,
and that word alone fetched the 25 KB Cyrillic face and cost `/about` about
150 ms of LCP in Lighthouse, so on a page that isn't Russian that link is set
in the local face. JetBrains Mono keeps its static 400, 500 and 600. The share cards
(`scripts/share-cards.mjs`) still draw in Inter and Inter Tight, because satori
reads neither woff2 nor a variable font; they keep `@fontsource/inter*` until
a static Sofia replaces them.

**Fallback faces.** `--font-display` and `--font-sans` each name a local face
second, in `src/styles/fallback-fonts.css`, sized so a line wraps where the web
face will wrap it. The numbers were measured in Chrome, not guessed, in two
passes. First every heading and paragraph of the published snapshot, in each
language, set in the web face and in the local one, and the widths compared at
each weight. Then the result itself: every route's first screen at 320, 375 and
412 px laid out in the web faces and again in the fallbacks alone, with each
size stepped through a range, keeping the value that left the fewest pages with
anything moved. That pass moved two values, the display face at 800 in Latin
(78.7 to 80.2 %, which the home page's H1 needed at 412 px) and the text face
in Cyrillic (98.8 to 96.2 %). A third pass in S32 (2026-12-17) laid out the first screen of every Russian route at 320, 375, 412, 768, 1024 and 1440 px and counted the paragraphs whose line count differs from the web face's: 25 at 96.2 %, 8 at 94 %, so the Cyrillic text face is 94 %. Five of the eight are one OmniGrid paragraph, which moves at every size tried.
The bold Cyrillic text face was 93 % until 2026-12-18, set from headings and
paragraphs, and the words in bold are mostly buttons. They came out 4 % too
wide, so the two contact buttons wrapped until the web face arrived. All 13
Russian routes at twelve widths from 320 to 1440 px: 13 of 156 views moved at
93 %, none at 89.5 % once the contact buttons had 16 px to spare.

| Family | Local face | Latin | Cyrillic |
| --- | --- | --- | --- |
| `Sofia Sans Extra Condensed Fallback` | Arial Narrow Bold, or Liberation Sans Narrow Bold | 73.6 / 75.6 / 80.2 % at 600 / 700 / 800 | 74.7 / 76.6 / 79.7 % |
| `Sofia Sans Extra Condensed Scaled Fallback` | Arial Bold, Liberation Sans Bold or Roboto Bold, where neither narrow face is installed | 60.7 / 62.4 / 66.2 % | 61.4 / 63 / 65.5 % |
| `Sofia Sans Fallback` | Arial at 400–500, Arial Bold at 600–700, or Liberation Sans | 95.9 % and 90.2 % | 94 % and 89.5 % |

Both Sofias are 90 % ascent and 30 % descent with no line gap, and each
override is that divided by the face's size-adjust, because the overrides are
scaled with it. Most Android phones, Windows without Office and GitHub's
Linux runners have neither narrow face. There a full-width `system-ui` broke
the hero's heading mid-word, and Lighthouse in CI read a CLS of 0.096 on `/ru/`
when the face arrived. So a second fallback takes a regular bold every platform
has and scales it down until its lines are as long as the display face's: the
letters are smaller while the face loads, but the lines break in the same
places. Laid out alone, it matched the narrow face on every route at 320, 375
and 412 px. To check a change,
hold the faces with `motion:check --hold sofia --hold-ms 3000`
(`--hold sofia-sans-extra` for the display face alone) and compare the shifts.
A plain run shows a swap too, even on localhost: the faces land about 45 ms in,
after the first paint.

S25's held run (`--hold sofia --hold-ms 3000`, all 26 routes at 320, 375 and
412 px, plain and reduced, 156 views) failed none. 144 views moved nothing but
the nav, by 0.0003 at most. Twelve moved because a single heading or paragraph
wraps at a different word in the fallback than in the web face. That is a
property of the string, and no one size fixes it:

| Route | Width | Shift | What crosses a wrap |
| --- | --- | --- | --- |
| `/writing/baked-content` | 320, 375 | 0.023, 0.015 | the heading at 320 (it needs the display face at 79.6 % or less, and `/` needs 80.0 % or more), the excerpt at both |
| `/ru/writing/baked-content` | 320, 375 | 0.021, 0.015 | the excerpt |
| `/ru/work/proof` | 375 | 0.016 | one paragraph |

Plain, at 1024 px, `/` moved 0.005 and `/about` 0.010, again one paragraph
each. S30's pages are the same. `/ru/about`'s intro takes a third line in the
fallback at 1024, 768 and 320 px, 0.004 to 0.012 in a plain run. On
`/writing` at 320 px, the post's title, the heading in the table above, now on
its card, reads 0.03.

### Weights

Five. `--font-weight-*: initial` removes the rest.

| Utility | Weight | Use |
| --- | --- | --- |
| `font-normal` | 400 | body |
| `font-medium` | 500 | nav, labels, emphasis inside body text |
| `font-semibold` | 600 | UI and the role line; the H1 thesis |
| `--font-weight-bold` | 700 | comp B's H2, H3 and card titles, through the heading size (below). Not a class: the lint refuses `font-bold` |
| `font-black` | 800 | the name, company names, the headings that set it today, and the big mono numbers |

`font-black` is 800, not CSS's 900: it is the heaviest weight the site sets,
and the name keeps `eslint.config.js` true. Nothing is set at 900.

**A heading size carries its own weight** (S26's call). Each `text-heading-*`
sets `--text-heading-*--font-weight` in the tokens, so `text-heading-large`
alone is comp B's 700, the weight in the scale's table below. A weight class
on the same element still wins, because Tailwind reads the size's weight
through `var(--tw-font-weight, …)`: `font-black` on a section heading is 800.
Body, caption and label sizes carry none, so a run inside bold text stays
bold. A heading size used for something that isn't a heading, such as a big
mono number or a quote mark, names its weight, usually `font-normal`. Comp B's
buttons are 700 too, which no class gives (the lint refuses `font-bold`), so
their words take the type role `type-button`.

### Scale

Fluid, `clamp()`-based, one leading and one tracking per size. The display
sizes close to a leading under 1, because the extra-condensed face is tall and
its caps leave room.

| Utility | Size | Leading | Tracking | Family, weight | Use |
| --- | --- | --- | --- | --- | --- |
| `text-heading-display` | 56 → 112 px | 0.84 | −0.005em | display, 800, uppercase | the name; a case study's title, in its own case |
| `text-heading-xlarge` | 40 → 72 px | 0.9 | 0 | display, 700 | a page title |
| `text-heading-large` | 36 → 56 px | 0.95 | 0 | display, 700 | **the section heading** |
| `text-heading-company` | 36 → 48 px | 0.9 | 0 | display, 800, uppercase | a company's name, the role under it in `text-body-large` semibold |
| `text-heading-thesis` | 32 → 44 px | 1 | 0 | display, 600 | the H1 thesis |
| `text-heading-medium` | 32 → 40 px | 0.95 | 0 | display, 700 | the name of a case study's part |
| `text-heading-small` | 28 px | 1 | 0 | display, 700 | a card title, a metric |
| `text-body-large` | 20 px | 1.5 | 0.005em | sans | the role line, a lede |
| `text-body-regular` | 18 px | 1.6 | 0.005em | sans | body; a paragraph runs at most 68ch |
| `text-body-small` | 15 px | 1.55 | 0.005em | sans | dense UI, table cells |
| `text-caption` | 13 px | 1.5 | 0 | sans or mono | captions, badges, data |
| `text-label` | 11.2 px | 1.4 | 0.2em | mono | see `type-label` |

Each size follows the width and the height, whichever is smaller (owner,
2026-12-16, so a first screen fits the screen): the name is
`clamp(3.5rem, min(7vw, 10.5svh), 7rem)`, a section heading
`clamp(2.25rem, min(3.9vw, 6.4svh), 3.5rem)`. At 1440 × 900 the name is
94 px and a section heading 56 px; a screen 720 px tall takes them down to
76 and 46. Comp B's were a quarter larger and followed the width only. On a
phone the name takes `clamp(3rem, min(17.5vw, 10svh), 5.5rem)` instead, which `.hero-name` sets below 640 px
(`src/index.css`). Heading sizes carry their own leading and tracking; do not add
`leading-tight` or `tracking-tight` next to them.

**Text breaks only where its room ends** (owner, 2026-12-19). A heading has no
`max-w`, no forced line breaks and no `text-balance`, which breaks a line early:
`text-pretty` keeps the last line from being one word. An intro of a sentence or two under a
heading takes the full width too. Only running paragraphs have a measure, one
for all of them, `max-w-[39.44em]`, and none where a column is narrower. The
hero's paragraph stops a little sooner, clear of the photo, and the footer's
line keeps its two sentences on a line each.

**Measures are in em, never ch.** `ch` is the width of the current face's
zero, and the fallbacks' zeros are narrower: 14 % in the display face, 8 % in
the text face. A `max-w-[60ch]` box is therefore narrower until the web face
arrives, and its lines rewrap when it does. Write the measure in `em` at the
web face's own ratio, which is the same width once the face has loaded and
keeps it while the fallback stands in. 1ch is 0.58em of Sofia Sans at 400, and
0.387, 0.398 and 0.416em of the display face at 600, 700 and 800. So the one
measure of running text, 68ch, is `max-w-[39.44em]`. Tailwind's `text-xs…text-9xl`
and any `text-[11px]` are removed and linted. The TypeScript tokens give each
heading's size at 375, 768 and 1280 px (`fontSizeAt`) for code that needs a
number.

### Type roles

Three named combinations, so a component says what a run of text *is*:

```
type-label   font-mono · text-label · uppercase · tracking 0.2em · medium — no colour
label-mono   type-label in primary-500 — the section eyebrow
type-button  font-sans · 1rem · leading 1 · tracking 0.01em · bold — a button's words
```

`type-label` and `type-button` are generated with the tokens
(`packages/design-tokens/scripts/build.mjs`); `label-mono` is in
`src/index.css`.

`type-label` replaced 71 copies of `font-mono text-xs uppercase tracking-wider`.
Give it a tone: `type-label text-tertiary-ink/55` for a table header,
`type-label text-secondary-400` for a badge on a widget.

### The kit's two types

The imported portfolio kit is gone (S30). The two block types it left,
`kit_faq` and `kit_writing`, keep their schemas and their CMS forms, and the
site draws them on this scale like any section: `Faq.tsx` and `Writing.tsx`.
Neither draws the eyebrow or the glyph its fields hold, and the title's three
parts (lead, accent, tail) read as one line (`joinedTitle` in
`src/components/layout/section.ts`).

## Spacing, breakpoints, radius

A 4 px base, with named steps for the gaps a design decides:
`spacing-2xs` 4 · `xs` 8 · `sm` 12 · `md` 16 · `lg` 24 · `xl` 32 · `2xl` 48 ·
`3xl` 64 · `4xl` 96, as CSS variables and in the TypeScript tokens. In a
class, Tailwind's numeric scale (`gap-2`, `p-4`): the named steps are kept out
of `@theme` on purpose, because `max-w-md` would resolve to `--spacing-md`
ahead of the container scale.

Four spacings grow with the viewport, each a clamp from comp B:

| Token | Clamp | 375 px | 1280 px | Use |
| --- | --- | --- | --- | --- |
| `spacing-gutter-x` | `clamp(20px, 5vw, 80px)` | 20 | 64 | the page's side margins: `px-gutter-x` |
| `spacing-section-y` | `clamp(64px, min(7.5vw, 12svh), 120px)` | 64 | 96 | the air between sections: `py-section-y` |
| `spacing-card-padding` | `clamp(22px, 2.6vw, 36px)` | 22 | 33 | inside a card or a panel |
| `spacing-stack` | `clamp(28px, 3.6vw, 48px)` | 28 | 46 | the gap under a heading |

The `-mobile/-tablet/-desktop` tokens are the same clamps evaluated at 375, 768
and 1280 px, for code that needs a number. `spacing-grid-gap`,
`clamp(16px, 2vw, 24px)`, is the gap between the page grid's columns.

Breakpoints are Tailwind's (`sm` 640, `md` 768, `lg` 1024, `xl` 1280), and
the tiers are mobile (below `md`), tablet (`md` to `lg`), desktop (`lg` up).

Radius: `rounded-full` for buttons, pills and dots, `rounded-lg` (10 px) for a
panel, a screenshot, an input, a small tile, a demo's surface or a modal,
`rounded-xl` (20 px) for a card and an icon well.

## Metal and glass

The owner asked on 2026-12-20 for every button in the manner of johuniq's
[Liquid Metal Button](https://21st.dev/community/components/s/button?preview=%2F%40johuniq%2Fcomponents%2Fliquid-metal-button),
and for a little liquid glass on the cards. Both are CSS in `src/index.css`: no
script, no WebGL and nothing to load, so they are in the prerendered page and
work with scripts off.

**A button is liquid metal.** `src/components/ui/button.ts` has them all, and a
new button takes one of these rather than classes of its own:

| Constant | What it is | Where |
| --- | --- | --- |
| `BUTTON_PRIMARY` | a coral face, 50 px tall | the action on the page's ground |
| `BUTTON_DARK` | a dark face, 50 px tall | the second way forward. On a coral field it is the first, and the coral one the second |
| `BUTTON_SMALL` | a dark face, a thinner rim | beside words: the terminal's button, the address's copy, a failed demo's reload |
| `ICON_BUTTON` | a 48 px circle | the lightbox's controls, the carousel's arrows, a profile under a testimonial |

The language switch and the phone menu's glyph wear `metal` directly.

- `::before` is a disc of chrome bands behind the button, and `::after` is the
  face, inset by the rim (`--rim`, 2 px). Turning the disc makes the metal run
  along the rim. Only `transform` and `rotate` move.
- The metal turns once as the page opens, in 4 s, then with the page as it
  scrolls (`animation-timeline: view()`, where the browser has it). Under a fine
  pointer or keyboard focus it runs, and it stops where it is when they leave. A
  button that can't be pressed doesn't answer the pointer.
  Nothing turns by itself for longer than 5 s, which would need a way to stop it.
- Under reduced motion the metal stands still. The face still brightens under the
  pointer and gives under a press. High contrast (`forced-colors`) draws a plain
  border in its place.
- `.metal` clips what it holds, with `overflow: clip`. `hidden` would make the
  button the scroller its own `view()` reads. A focus ring on something inside
  it has to be drawn inside, as the language switch's is.
- Not metal: links in words and lines that lead on (`ArrowLink`), the contact
  icons, which the owner wants bare, a tool's name in the stack, chips and dots.

**A card is a pane of glass, a little.** `.glass` draws a rim that catches the
light at the top left and the bottom right, a faint sheen where the light comes
in, and a lit foot. The words stay on the pane's own colour: at the brightest
point of the sheen the secondary ink reads 6.0 and `text-tertiary-ink/55` 4.7.

- `--pane` is the pane's colour, `tertiary-raised` unless said, and `--lift` the
  shadow under it. Set those, not a background or a shadow.
- `glass glass-frame` goes round a picture: the rim, and a glint over the corner
  the light comes from. The frame needs `relative` and `overflow-hidden`.
- `RAISED` in `src/components/layout/section.ts` is the raised card, and
  `.case-study-card` the demo's surface. Both are this glass.
- Nothing is blurred. What stands behind a card is one flat colour, so a backdrop
  filter would cost a layer for each card and show nothing.

`src/__tests__/liquid-metal.test.ts` holds the rules a later edit could break.

## Page grid

Every page sits on one grid, comp B's `.wrap`: the page at most 1440 px wide,
the gutter (`spacing-gutter-x`) inside it, and the content in the column left
between. The content is the full width less two gutters up to 1,600 px, where
the gutter stops growing at 80 px, and 1,280 px from there on: 1296 px at 1440,
922 at 1024, 335 at 375, 280 at 320. Comp B's own CSS says so (`max-width:
1440px` on a border-box with the gutter as padding); the earlier note here that
its content runs to 1440 px read the page's width as the content's.

| Token | Value | In CSS |
| --- | --- | --- |
| `layout.page` | 1440 px | `--container-page`, `max-w-page` |
| (derived) | the page less two gutters | `--container-content`, `max-w-content` |
| `layout.columns` | 12 | `--grid-columns` |
| `spacing.grid-gap` | `clamp(16px, 2vw, 24px)` | `--spacing-grid-gap` |

`PageGrid` (`src/components/layout`) draws it: the `.page-grid` box, and with
`columns` the twelve columns, for children that place themselves with
`col-span-*`. `as` makes it the element itself, so a header or a footer needs no
wrapper. The nav and the footer use it. A section not rebuilt yet gets the same
box from `px-gutter-x` outside and `max-w-content` inside, so its left edge is
the nav's; the hero moved in S27, and S28–S31 move the rest as they rebuild
them. Measures
inside the column stay in em (Typography).

**The nav** is `PageGrid as` a row: the logo, then the links in the text face
at 500, secondary ink at rest, coral under the pointer, and for the page
you're on ink over a 2 px coral rule.

**The hero** (`HeroSection.tsx`, S27) is comp B's first screen on twelve
columns. The name is the eyebrow's words before its first " · ", on one
line where it fits, in `text-heading-display`; the role is the rest, then the availability
beside a `secondary-500` dot, the thesis as the one H1 (its highlighted run
quieter, since coral is for actions), the paragraph, and two
buttons, the coral one and the dark one. The words take seven columns from 640 px, the full width
below. Beside them stands a robot, not a face (owner, 2026-12-19: the face is on
`/about`). `heroFigure` draws it where the block's `photo` is empty or
`/about`'s; another photo, a file in the site's own folder, is drawn as it is
and fades at its left and bottom. On a phone the figure stands in columns 9 to
12 beside the role; from 640 px it stands at the right edge, clear of the words'
seven columns, and fades at its foot behind the ribbon. From 1024 px the hero is
the screen less the tools' ribbon, at most 940 px, so the ribbon shows without a
scroll (owner, 2026-12-19), and the words stand in its middle. Under reduced
motion the tools are light words on the ground, so the robot ends above them.
Its layout is `.hero` and `.hero-photo` in `src/index.css`, not utilities: a few
rules cost the stylesheet less than the responsive classes.

**The robot** is our own drawing, `src/gl/hero/robot.ts`, in the theme's ink,
corals and green. Its face is a screen with the same rounded corners as the
squares behind it, and the lamp on its antenna is the green of the availability
dot. It looks at the mouse, glances about and blinks by itself, and smiles while
the mouse is on one of the hero's links. It is a decoration, with `alt=""`.
`hero-robot-v1.webp` is its still picture, with a copy 360 px wide in its
`srcset`: it stands until the drawing has faded in over it, and for good where
there is none. `node scripts/robot-still.mjs` draws both files from the shader:
run it after a change to the robot, its pose at rest or the theme's colours.

Behind all of it, and behind the ribbon, is a grid of glowing rounded squares
(owner, 2026-12-19; `HeroScene.tsx`, `src/gl/hero/squircles.ts`, our own shader). It
is drawn in the theme's `primary-500` and `primary-700` with the ink where the
light is hottest, so here the owner lets coral decorate. It comes once the page
has loaded, over the page's own ground, and the cells near a mouse light up.
`.hero-scene` dims it to 25 % under the words: all over on a phone, the left
part from 640 px. The quieter words there are the ink at 80 % rather than
`tertiary-muted`, which keeps every line above 4.5:1 on the brightest line.
Change the grid's colours, its light or the dimming and measure that again, with
the mouse over the words.

**Below the case studies** (S29) the home page reads as comp B, with comp A's
claims. None of these sections has an eyebrow: the heading says what it is.

- **The claims** (`ImpactStrip.tsx`) are the numbers as sentences in the
  display face at `text-heading-thesis`: the number at 900, what it counts,
  and the source in mono `text-caption`, raised to the line's top beside the
  last word. Below 640 px the source takes its own line (`.claim-source`).
  A claim that names its proof keeps the proof line (Proof and time).
- **The roles** (`experience/RoleColumns.tsx`) are the `experience` block with
  `compact` on: the company in `text-heading-company`, then the role, the
  period in mono and one line, a column each from 1024 px and stacked below,
  with no axis. `limit` shows that many from the newest; publish doesn't check
  settings, so anything but a whole number from 1 shows every role.
- **A line that leads on** (`ui/ArrowLink.tsx`): coral `type-button` words and
  comp B's arrow, which steps right on hover. "Full experience" is one, and so
  is a work list's line under its cards or rows (`linkLabel`, `linkHref`).
- **The contact** (`ContactCTA.tsx`) closes on a coral field, on the home page
  and as `/contact` itself: the availability and the heading on the left, the
  body, the address large, the CV as the dark button and the profiles on the right,
  from 1024 px. The address is the only link that writes to me (owner,
  2026-12-20). Words and the dot take `primary-fg`, the ground's colour, whose
  contrast on coral is the buttons' own. The focus ring inside the field is
  `primary-fg` too, since a coral ring on coral is invisible.
- **Contact icons** (`ui/ContactIcons.tsx`), in the footer and on the coral
  field (owner, 2026-12-20): bare 20 px marks with no frame on 44 px targets.
  Spacing is measured from the marks, not the targets. In the footer they turn coral under the
  pointer; on coral the dark marks turn to the ink, 2.5:1, which is for the
  pointer alone: at rest and in focus they keep `primary-fg`'s 6.6:1.
- **Capability cards** (`sections/s33/Capabilities.tsx`), "What I do" on the home
  page (owner, 2026-12-20): as tall as their words, with no number and no line
  icon. The picture stands on the right, 128 px from 1024 px up and 64 px beside
  the heading below that. The four are one set, ceramic, dark glass and coral,
  after the hero's robot; a new one follows the prompt in
  `docs/plan/asset-prompts.md`, section 6.

**`/about`** (S30) opens on the name as the title card, the one H1, in
`text-heading-xlarge` at 900 in capitals, then the role, the availability dot,
the lede (its highlighted runs in `tertiary-muted`), the paragraphs, the facts
as a two-column `dl` with mono terms, the CV as the coral button, the address
with its copy button, and the profiles. The portrait is a badge on a strap:
React Bits' Lanyard itself (owner, 2026-12-19), in three.js, in
`LanyardPortrait.tsx` and `src/lib/lanyard/`, with its licence beside it. On a
phone it is in columns 9 to 12 beside the name, from 640 px beside the words,
at most 20 rem wide (`.about-photo`). It drops in from the side, sways in a
light breeze, can be dragged and thrown over the whole section, and a click or
Enter turns it to the second photo, with digital rain behind him. three.js is a
chunk only this page fetches, after it has drawn. The HTML holds a still card
with the same photo, which is what there is without WebGL or on a machine that
would draw it in software. Under reduced motion the badge has no drop, breeze
or rain, and its frames stop when it rests. Focus on its button holds the
breeze. The photo is asked for at low priority, so on a phone the words, not
the picture, are the largest paint and the page gets its stylesheet in the
head. The roles below
are the full timeline: the company in `text-heading-company` and the role and
period on four columns, the words and the stack line on eight from 1024 px. The
stack is its groups two across, each name in the display face, and the
questions are two across from 1024 px (Faq). No section has an eyebrow or a
rule between rows. Section headings and the line under them are
`SECTION_HEADING` and `SECTION_INTRO` in `src/components/layout/section.ts`;
buttons are in `src/components/ui/button.ts` ("Metal and glass").

**The Lab on the home page** (`lab_carousel`, owner, 2026-12-20) is the page's one
centred section: the Creative Lab logo, the title at `heading-xlarge`, a line and a
coral button over a belt of cards the width of the screen, after ravikatiyar162's
Hero 3 on 21st.dev. Every exhibit has one card, 3:4, leaning by turns (-2.5deg and
3deg), with its name on the card's own colour melting into the poster. Pointed at or
focused, a card stands up straight and shows its line. In the HTML the belt is a row
that scrolls sideways, which a reader who asked for less motion keeps;
`src/motion/lazy/lab-belt.ts` moves it, 38 px a second, along a shallow arc. It stops
under a pointer, can be pulled, thrown or scrolled sideways, stays where a finger
leaves it, and brings a card focused from the keyboard to the middle. The posters are 16:10, so `LabCarousel`
names which side of each a tall card shows. Its styles come with it
(`lab-carousel.css`), not in the page's stylesheet.

**`/writing`** (S30) is the newest three posts as cards two across from 768 px,
like the tiles below: the cover in a 4:1 band, the date and reading time in
mono, the title as the card's link, the excerpt, the "read" line. An English
post on a Russian page marks its title and excerpt `lang="en"`.

**The footer** is the `site` page's blocks in one `<footer>`, the page's one
footer landmark, on twelve columns; `BlockRenderer` hands each block `chrome`,
and each says what it spans. In reading order:

- `site_footer`: a subgrid across all twelve, the first eight from 1280 px.
  Who and how the site is built, the pages, how to reach me: four columns
  each from 1024 px (3, 2 and 3 of the eight from 1280), the pages and the
  contacts side by side from 640 px.
- `lab_teaser`: a card, the drawn specimen still and small, the line, one link.
  The last four columns of the first row from 1280 px; below that the full
  width, its poster and words on the links' columns.
- `terminal_footer`: the button that opens the terminal, and the terminal under
  it, across all twelve. The button's words are the `site_footer` block's.

The footer isn't drawn on a 404, and stays mounted there, hidden, so its link
handling is attached when the reader moves on.

## Motion

D5 asks for one animated or interactive idea per section, one that explains
the work, and nothing else moving. This section is how. The principles behind
it are in `docs/archive/plan/milestone-3.md`, under "Principles".

### Tokens

| Token | Value | For |
| --- | --- | --- |
| `duration.instant` | 100 ms | A press, and anything that answers the pointer at once |
| `duration.quick` | 150 ms | Hover, colour, and the gentle form of anything that moves |
| `duration.base` | 300 ms | Something arriving: the reveal, a panel, a layer parting. The longest a control takes |
| `duration.slow` | 500 ms | A larger move that explains something, never on a control |
| `easing.arrive` | `cubic-bezier(0.22, 1, 0.36, 1)` | Anything entering or answering: quick to start, long to settle |
| `easing.linear` | `linear` | Constant motion, such as a packet in transit |
| `reveal.rise`, `step`, `steps` | 8 px, 60 ms, 4 | How far a revealed element rises, the gap between elements that arrive together, and the most steps before the rest arrive at once |

They are the `motion` group of `tokens.json`. CSS reads
`--motion-duration-*`, `--motion-easing-*` and `--motion-reveal-*`, and a class
uses `duration-instant`, `duration-quick`, `duration-base`, `duration-slow` and
`ease-arrive`. Code that can't take `var()`, such as Web Animations and timers,
imports the numbers: `import { motion } from '@norav/design-tokens'`, and
`motion.duration.base` is `300`. A duration or a curve typed by hand is a
finding in review.

### When to animate

- To explain how something works, to show that a state changed, or to answer
  the pointer. Not to decorate.
- As often as it's seen. What a reader does many times a visit, such as the
  terminal's commands, answers within `instant` or doesn't animate. A move
  between pages is the one exception: a `quick` crossfade that starts only
  once the next page is ready, so it adds no wait ("Between pages"). What they
  see once a visit, such as a diagram's run, may take a sequence of `base`
  steps.
- A control's motion takes `base` or less. Longer is for a move that explains
  something.
- Only `transform` and `opacity` move. Entering and answering use `arrive`.
  Nothing uses `ease-in`, and nothing transitions `all`.
- Keyboard shortcuts never animate, and a button pressed from the keyboard does
  exactly what a click does.
- Hover motion applies only under `(hover: hover) and (pointer: fine)`, because
  a touch screen sends a hover with each tap. Tailwind's `hover:` checks only
  `(hover: hover)`, which is enough for a colour. Motion on hover needs the
  full query: in CSS a media query, and in code a `matchMedia` check before any
  pointer listener is added.

### The tools' ribbon

`TechMarquee.tsx` (owner, 2026-12-19) is one ribbon in the ink, waving across the
page under the hero, with the names along it in the ground's colour. The idea is
React Bits' TextLoop; the code is ours, with no GSAP. The wave is in the
prerendered page and scales with its height alone, `--wave`, so a wider screen
shows more of it. `lib/text-loop.ts` moves only the text's `startOffset`, while
the ribbon is on screen: each frame lays the text out again, about 2 ms with the
processor slowed four times, so a page takes one of these. Pointing at it, or
reaching it from the keyboard, eases it to a stop. Reduced motion gets the names
as a list. No letter spacing on the ribbon: Safari leaves it out of a text's
length, and the loop would jump.

### Static first

- Every visual is in the prerendered HTML in its final, readable state, and
  motion is added after hydration. Nothing above the fold starts invisible and
  waits for script. What only the motion uses, such as a diagram's packet and
  the outlines that light as it lands, may start hidden, because the drawing is
  complete without them.
- Nothing in the hero waits, and only the grid and the robot move. On a phone its LCP
  element is the paragraph under the H1, on `/` and `/ru/`; from 1024 px it is
  the robot's still picture. It asks at low priority, because Lighthouse's
  simulation counts a picture that finishes before a text LCP as blocking it.
- A drawing reserves its box, with `width`, `height` and `viewBox` on the `svg`
  and `h-auto w-full`, so its motion can't shift anything. Below the width it's
  drawn from, it's `display: none`. A wrapper that exists only for the wide
  layout is `display: contents` below it, so the narrow layout is exactly what
  it was without it, its shifts included.

### Demos

Proof is the one demo left, and no page places it now: the four others went on
2026-12-20, when the Lab took their place. A demo's page shows the demo before its
code arrives, and nothing moves when it does.

- Each demo block is a lazy section (`src/content/blocks.tsx`) whose chunk holds
  `DemoFrame` (label, heading, description and pills) and the demo's blueprint,
  in `src/components/sections/blueprints/`. Both are prerendered, so the HTML
  shows them and React keeps that markup until the chunk comes. Neither may
  reach the entry: `chunks:check` and `entry-imports.test.ts` say so.
- The widget is a second lazy component (`demoCode`), mounted only in the
  browser: at once in the first screen, and further down when it comes within a
  screen of the viewport (`whenInView`, margin `100%`). Its root is `Arrive`,
  which fades it in over the blueprint in `motion.duration.base`, then takes the
  blueprint away. The gentle form swaps them without the fade. A demo with a
  piece of its own still to load passes `ready={false}`
  and waits unseen over the blueprint until it has it. If the widget's code
  fails, or the widget throws, the blueprint comes back and the page stays.
- The blueprint is the widget at rest, drawn in HTML on the same class
  constants (`blueprints/layout.ts`), so it is the widget's size at every width.
  Words are drawn as unseen text on a faint bar (`Words`), so they wrap where
  the widget's do. Controls are dashed outlines (`OUTLINE`, `ACTION`) with the
  widget's display type: an inline-block beside an inline-block, a flex item
  that shrinks where the widget's shrinks. It is `aria-hidden` and `inert`; a
  screen reader gets the frame's heading.
- Four things made a blueprint taller than its widget, each at one width:
  - Flex shrinks an item by its size inside the border, so a ring is drawn on
    a child (`Dot`).
  - Chrome hyphenates one text node differently from several. Write the text
    as the widget does: `{count} {label}`, not a template string.
  - A native control's line is as tall as the browser draws it. Draw a faint,
    disabled one, not a box.
  - A `pre` keeps the browser's `white-space` unless the class is on the `pre`.
- To check one, hold the widget's chunk (`--hold Widget-` below) and compare
  the blueprint's height with the live stage's at each width, in both
  languages.
- A demo is drawn in comp B's vocabulary (S31): its surface is
  `.case-study-card`, the cards' glass on the card colour, nothing blurred
  behind it and nothing glowing; a panel opens with its name in mono, no
  window dots; its action is the site's button (`BUTTON_PRIMARY`, and
  `BUTTON_DARK` for the way back); a chosen option is in the ink; mono is
  for data (counts, prices, code, logs, node names) and the text face for
  words (labels under a number, product names, notes). A card's label is a
  `p` in `type-label`, not a heading, because the frame's title decides the
  level. The blueprint changes with the widget, in the same commit.
- A row of options in the text face sits in `CHIPS`, a grid of cells no
  narrower than the widest chip in either face, not in a wrapping flex row.
  The fallback face is a few pixels off Sofia's on a short label, and a flex
  row breaks where the labels' widths sum past the row's: at 412 px the
  third activity chip fit in one face and not the other, and Lighthouse read
  a CLS of 0.014 on `/work/proof` when the face landed. In cells, where a
  chip sits depends only on the row's width. The widest chip today is
  "Jumping Jacks", 123 px in the fallback face against a cell of at least
  8rem (128 px); a longer label needs a wider cell.

### `Enhance`

```tsx
const loadSpecimen = () => import('@/gl/lab-specimen')

<Enhance load={loadSpecimen} when={canRunHeavy} className="lab-specimen">
  <SpecimenPoster />
</Enhance>
```

`Enhance` (`src/motion/Enhance.tsx`) renders its child on the server and on the
first client render, so hydration matches. Then it waits for `load`, for the
element to come within 200 px of the viewport, and for an idle moment (two
seconds at most), imports the motion, and starts it on its wrapper. The motion
plays only while the element is on screen in a visible tab. If the chunk fails
to arrive, the static form stays and nothing is reported to the reader. A heavy
form, such as canvas or WebGL, passes `when={canRunHeavy}`. `canRunHeavy()` says
no under reduced motion or Save-Data, on a 2g connection, below 4 GB of memory
or 4 cores, or without WebGL2.

A motion module exports `start(root, { mode })`, which returns
`{ play, pause, stop }` (`src/motion/types.ts`):

- `start` sets everything up paused. `Enhance` plays it while it's visible.
- `play` resumes. It never restarts a motion that has finished.
- `stop` removes the module's listeners and cancels its animations, which
  leaves the drawing as React rendered it.
- It moves things with the Web Animations API, never through React state, so
  the markup never changes.

The module lives in `src/motion/lazy/`. `chunks:check` keeps that folder off
the first page, and the build names its chunk `motion-<file>-<hash>.js`, which
has its own budget. A module placed anywhere else falls under the "any other"
budget unseen. A diagram's motion is the one exception, under "Diagrams" below.

A visual's static form needs no code on the first page either. Put it, with
`Enhance` and its schedule, in a component loaded through `lazy()` inside
`Suspense`, as a demo block is. The prerendered page already shows it, and
React keeps that markup until the chunk comes. A visit from another page
renders first, so the fallback holds its box. Add its folder to `LAZY_ONLY` in
`scripts/chunk-graph.mjs`, and hold its chunk back with `motion:check --
--hold <chunk name> --hold-ms 3000` to see nothing move while it comes.

### Diagrams

A system drawn in code is a diagram, in `src/diagrams/`. Its spec places each
node on a grid for each layout, draws zones around the systems the nodes run
in, joins them with edges, and lists the runs its buttons send through it
(`publish-pipeline/spec.ts`). Its words, EN and RU, sit beside it in a module of
their own, because the snapshot has no room for them. `registry.ts` maps the id
a `case_study` row names to both, and an id it doesn't know draws nothing.

```tsx
<SystemDiagram id={diagram} caption={diagramCaption} className="story-part" />
```

- `Diagram` renders a `figure` named by its caption. Inside it are a hidden
  ordered list of the steps, each under the system it runs in; a wide drawing
  from 768 px and a narrow one below, both `aria-hidden` and both in the HTML,
  so the stylesheet picks one; and a button for each run. A word missing in
  either language fails the prerender.
- The buttons are in the static form. A press before the motion has arrived
  says the run's outcome at once in the figure's live region, and stays on the
  root as `data-pending`. The motion plays it once it starts, without saying it
  again.
- One module, `kit/motion.ts`, runs every diagram from its spec, in the layout
  the reader sees. In full, a packet travels each leg in `base`, at one pace,
  and lights each stop as it lands, and the outcome is said as the run ends. In
  the gentle form each press lights the next stop over `quick` and says its
  name. Its chunk is `diagrams-motion-<hash>.js`, within the diagrams budget of
  12 KB gzip, and `chunks:check` keeps `src/diagrams/` off the first page.
- A run is `stops` along arrows. Its last stop can refuse it, or be `down`, a
  whole system or a single step, which is cut. Either way the packet is
  stopped on the border it arrives through, under a cross, so a cross never
  sits on a name. `resume` carries a lost run on from elsewhere, as a fallback
  does: the packet fades where it was lost and shows again at the first stop
  of `resume`, and the gentle form steps on through it. An edge marked
  `around` runs through the lane right of the drawing, for a line back up a
  column, such as a poll, that would otherwise cross the steps between.
  `layout.test.ts` holds every diagram, in both layouts, to the same rules: no
  line along another, through a node it doesn't join or across a system's name
  in either language, and each drawing within 272 px narrow and 688 px wide.
- A new diagram is a spec, its words, a line in `registry.ts` and an id in
  `packages/content-schema/src/diagrams.ts`. `registry.test.ts` checks each one
  against its spec, in both languages.

### Work index pictures

Each row of a work index has a picture under its title, in a 16:10 box the
page reserves, at most 320 px wide. A row whose page has no picture has no
box. The rows gain no words.

- A case study's row draws its diagram small, from the same spec, in
  `<Schematic>`: zones, edges and nodes, no labels, in the HTML. Its motion is
  a chunk of its own, `src/diagrams/schematic/motion.ts`, loaded through
  `Enhance` only for a fine pointer without reduced motion or Save-Data
  (`mayMoveOnHover`). When a mouse comes onto the row, or keyboard focus
  reaches it, the packet runs the longest run that ends well once, at about
  two seconds in all, lighting each step it lands on. A tap, reduced motion or
  Save-Data leaves the drawing still.

The site shows no video (owner, 2026-12-18): no clip plays on a card or in a
case study, and the CMS has no field for one.

**A case study's page** (`CaseStudy.tsx`, owner, 2026-12-18) opens with the
title in `text-heading-display`, the format, the description and the stack in one
column of five, and the screens on their devices with their caption beside them on
seven, both centred in the row (owner, 2026-12-21). One without the other takes the
full width. Then the numbers in a row.
Context and problem stand in two columns; with a diagram they stack, from
1280 px, beside its raised panel. Decisions are columns, three when their count divides
by three, else two, each under a hairline. Outcome, retro and the links share
one raised panel. A part's name is over its words, never in a column of its
own beside them. Up to 1024 px all of it is one column, the numbers two.

A case study's captures sit on a laptop and a phone side by side
(`DeviceCarousel.tsx`, owner, 2026-12-18). A wide still goes on the laptop and
the upright still after it on the phone; one press moves both. A laptop with no
phone fills its column, up to 70% of the screen's height. The
screens' transforms are measured from the two photos in `public/assets/devices/`,
so a new photo needs new ones. When the study opens the page, the photos and the
first slide load at once, and the next slide after the page has loaded.

A work list whose `layout` setting is `cards` (the home page's and `/work`'s)
stacks its cards (`WorkCards.tsx`, owner, 2026-12-19): "Stacking Cards" by
vora-aryan (21st.dev, MIT) in the site's colours and type. A card is a row with
its number and title, then the words, the stack and the list's "read" line as a
button, then the picture, five parts to seven from 1024 px. The CMS's
`pictureSide` moves the picture to the left or to each side in turn.

- **Docking is CSS.** Each `li` is `position: sticky` under the header, one row
  lower than the card before it (`work-stack.css`), so it works with no script.
  Sticky needs no scroll box between it and the page: the body's overflow is
  `clip`, never `hidden`.
- On a phone or in a window under 43em tall, a strip shows instead of a row: the
  room goes to the card. One taller than the screen docks by its bottom.
- `tendStack` sets `--card-height`, so the cards are as tall as the tallest.
- **The depth is a chunk of its own** (`src/motion/work-stack/motion.ts`): a
  covered card eases back and darkens, and a picture settles from a closer view
  as its card comes up. It follows the scroll and has no clock. The original
  also eases the wheel; ours leaves scrolling to the browser.
- A click on a covered card's row brings it back. Keyboard focus brings up a card
  that is covered or still low on the screen. Enter or a click with a modifier
  opens the page. `tendStack`
  listens on the list, ahead of the site's own link handler (`useRouterLinks`).
- Under reduced motion the cards stand one under another.
- The band is the item's own picture, chosen in the CMS, else the first figure
  of the page's case study, else its diagram.
- The picture's box is the stylesheet's, so nothing moves when the file comes; a
  wide one fills it from its top or its focal point, an upright or unmeasured one
  sits whole. Its size comes from publish, else `src/content/image-sizes.json`,
  which only the cards' chunk reads.
- A diagram draws labelled from 768 px, at most 44rem wide, on the page's own
  ground, and runs the row's hover packet. Below 768 px its words would be too
  small to read, so a phone gets the wordless schematic.
- The whole card is one link, named by its title. The "read" line is
  `aria-hidden`, and the focus ring goes round the card.
- The card makes its own stacking context and the band sits under it at
  `z-index: -1`, so the title link's box covers the band as well as the words.

A list whose `layout` is `tiles` (S30) draws smaller
cards, two across from 768 px (`WorkTiles.tsx`): a 16:10 band, then the title
in `text-heading-small`, the description, the stack in mono and the list's
"read" line. The band is the page's picture, else its
schematic, else no band. As on a card, the whole tile is the link and the
heading the only words above the list. From 1024 px its picture stands turned 9°
into the page, the two columns mirrored, and faces the reader under a fine pointer
or keyboard focus. `/work` draws its case studies as cards
(0054). No list draws `tiles` since the demos went, nor `rows`, the default.

### Proof and time

- **A number's proof.** An impact stat with an `href` links to the page that
  proves it. The whole stat is the link, named by its number, words and
  source. At rest the source is underlined, or the label when there's no
  source. On a fine pointer's hover, or keyboard focus, a 1 px `primary-400`
  line draws down beside the words, from under the number to the source:
  `scale-y` over `base` with `arrive`, and the underline turns `primary-400`.
  Under reduced motion the line appears at once. It follows `:focus-visible`,
  so the focus a click or tap gives draws nothing. A path the app renders is a
  router `Link`. A stat with no `href` renders as it did before.
- **The time axis.** `ExperienceTimeline` draws the roles on one axis above
  the full list (on `/about`; the home page's columns have none), from the first role's start to "Present", which is the snapshot's
  `publishedAt`, never the clock, so the prerendered and hydrated pages agree.
  `careerAxis()` in `src/content/career.ts` computes each bar's place when the
  page is built. The HTML carries it as `--a`, `--b` and `--lane`, and
  `.career-axis` in `src/index.css` places the bars, with no layout script. A
  month counts from its middle, so roles that hand over meet exactly, and
  overlapping roles take their own lane. The current role ends in a
  `secondary-500` dot, the axis's one live mark. From 768 px the axis runs
  left to right with a tick at each January. Below, it runs top to bottom with
  the present at the top, as the list does. The axis is `aria-hidden`: the
  list, with its periods, is what a screen reader reads. With no role dated
  there is no axis.
- **Stack to roles.** On `/about`, a stack item that names a tool in some
  role's stack is a button with `aria-pressed`. Choosing it writes `?tool=`
  with `replace` and no scroll. It marks each role that used the tool with a
  `primary-400` rule in the gutter and the tool's name in its stack line,
  lights its bars and takes the other bars to 30% opacity. Only bars dim, so
  no text loses contrast. The stack also lists the roles in a polite live
  region, because the rows are further up the page. The prerendered page is
  one file for every query, so `?tool=` applies after hydration. Bars change
  colour and opacity over `quick`, and under reduced motion at once.
- Tailwind 4's `scale-y-*` sets the CSS `scale` property, so a check reads
  `getComputedStyle(line).scale`, not `transform`.

### Between pages

- **A link the router follows** moves inside `document.startViewTransition`
  (`src/lib/page-transition.ts`), because `BrowserRouter` ignores
  react-router's `viewTransition`. The old page crossfades into the new over
  `quick` with `arrive`. A link that is the text of an `h1`–`h3`, such as a
  work row's title, travels into the next page's H1 over `base`: both carry
  `data-page-title` for that one transition, and never under reduced motion,
  where the crossfade alone is the gentle form.
- **Nothing waits for it.** `useRouterLinks` fetches the next page's section
  chunks and the transition's own 0.5 KB chunk when a link is pointed at,
  focused or touched, and nothing under Save-Data. A click waits up to 400 ms
  for those sections, then goes without a transition rather than show a
  frozen frame. A click before the chunk arrives navigates as before, and so
  does every click in a browser without view transitions. A section whose
  chunk has loaded renders at once (`preloadable`), so the new page is
  captured whole, not as its loaders.
- **What gets none:** a link to the page the reader is on, which replaces its
  history entry as `<Link>` does, back and forward, choosing a tool
  (`?tool=`, a `replace`), and a fragment on the same page, which stays the
  browser's jump. The other language is a full load and crossfades by
  `@view-transition { navigation: auto }`.
- **Fragments.** Another page starts at its top, unless the link's fragment
  names one of its sections (a block's anchor, which `BlockRenderer` writes as
  `data-section`): then the fragment goes along and the page lands on that
  section, 6rem down so the fixed menu clears it (`scroll-margin-top`). `/work#case-studies`
  is one (S30). Without a transition,
  the click waits for the page's sections, so the reader lands on the section
  and not on its loader. An address typed or shared lands the same way on
  arrival. Any other fragment is dropped. In preview the `preview=` key rides
  along to the next page, after the section if there is one
  (`#case-studies&preview=…`), so a reload still shows the draft.
- **Scroll and focus.** `useScrollToTopOnNavigate` runs in a layout effect, so
  the new page is captured at its top and never shows a frame at the old
  page's scroll. Focus is where it was before the transitions.
- **The 404 map.** `siteMap()` (`src/content/site-map.ts`) hangs every
  published page from its nearest published ancestor, or from the page that
  lists it, and `404.html` carries it as links. After the browser draws the
  page, the address asked for appears as a struck-through dead end under the
  page `nearestPage()` finds: an edit distance up to a quarter of its length,
  then the deepest page it starts with, then home. From 768 px the first level
  spreads into columns hung from one rule; below, it is an indented list. Its
  styles are `src/styles/site-map.css`, which comes with the not-found chunk
  and is linked in `404.html`, so no other page carries them.

### WebGL

The Lab teaser's specimen, `/work`'s radar, the Lab logo's glass and the hero's scene are in WebGL,
and D11 allows one context per page.

- `src/gl/` holds the helper and the piece. `acquireGL()` hands out the page's
  one context, and a second caller gets nothing and keeps its poster.
  `createStage()` compiles one fragment shader over a full-screen triangle,
  in parallel where the browser can, caps the pixel ratio at 1.5 and the
  buffer at 600,000 pixels, and gives the poster back when the context is lost.
- The poster is the static form. It's drawn in code from the geometry the
  shader uses (`lab-specimen/geometry.ts`), and it sits in the prerendered HTML
  in a box the stylesheet reserves. The canvas reads where the poster sits and
  draws onto it, so the two line up at every width. A published plate covers
  the drawn poster, which keeps its box.
- `Enhance` starts it with `when={canRunHeavy}`. It measures its first frames
  at 1% opacity, which over a poster of the same drawing is as good as unseen:
  5 to warm up, then 45. It holds when their median is within 20 ms and their
  90th percentile within 34 ms, and then fades in over `base`. Frames that are
  steady but slower, up to 40 ms, get a second look: 20 frames with nothing
  drawn. If the pace stays the same, the browser itself is held to it (to 30 a
  second on a low battery), and the drawing holds too. If it doesn't
  hold, the contour field is measured next, and if that doesn't either, the
  poster stays. `data-gl` on the box says which one shows. Never measure at
  opacity 0: Chrome then skips the GPU's work, and every frame seems to hold.
- It draws only while something changes: the measuring, and the light that
  eases after a fine pointer. At rest and off screen it asks for no frames.
- Its chunk is `gl-<file>-<hash>.js`, within the gl budget of 8 KB gzip, and
  `chunks:check` keeps `src/gl/` off the first page.
- `motion:check` reads the first screen, and the piece is further down, so
  check it in the browser. Throttle the network after `load`, scroll to it, and
  compare the box's rect and the `layout-shift` entries while the chunk comes
  and after. Force a context loss with `WEBGL_lose_context`, and count
  `drawArrays` calls at rest. CPU throttling doesn't slow a shader. To see the
  fallbacks, keep the main thread busy for 30 ms in each frame, or load the GPU
  with a heavy shader in a visible canvas of its own while the piece measures.

`/work` opens with React Bits' Radar (owner, 2026-12-19) beside its title:
`RadarScope.tsx` and `src/gl/radar/`, with its licence beside it. The HTML holds
the scope standing still, which draws its rings in as the page opens. The shader
lies over the same geometry (`radar/scope.ts`), measures itself as the specimen
does, waits for the rings, and takes the sweep on from where it stands. Its
contacts drift, the sweep marks each as it passes, and a fine pointer warms the
lines under it and is marked too. It is drawn in `secondary-500`, the live
mark's green, and draws every frame while it is on screen. Without a graphics
card, under reduced motion or when its frames don't hold, the still scope stays.
Beside the title, from 1024 px, it is no taller than what the first screen leaves
it, up to 38rem (owner, 2026-12-23).

`/lab` has the Creative Lab logo beside its title (owner, 2026-12-20): `lab/logo/` and
`src/gl/glass/`, with the licence beside it. The HTML holds the logo. A droplet lands on it, spreads
into a tile of glass that bends it at the rim, holds it for a second and lets go, 3 s in all. It plays
once each time the logo comes on screen, and at a click. It doesn't loop: what moves on its own beside
text for longer than 5 s needs a way to stop it.

- `logo/geometry.ts` is the one drawing: the still logo, the shader's field and the sample's place all
  read it. Change the logo there.
- `timeline.ts` turns a moment into the shader's numbers, with no canvas, so its tests read them. It
  begins and ends on the still logo, so the canvas and the SVG trade places unseen.
- The canvas is 1.6 tiles wide and reaches past the logo's box, over whatever is there. It takes no
  clicks. Between two plays it draws nothing.
- What is measured is the dearest frame, a full tile. If that doesn't hold, it tries once more at one
  pixel to one, and then the still logo stays.

The hero's scene (`src/gl/hero/`) starts with `when={canDrawHeavy}`, which is
`canRunHeavy` without the question of reduced motion: there, and where the
frames don't hold, it stands still in one frame. Where the processor would draw
it the ground stays bare and the robot's still picture stays.

- `layers.ts` draws it in three passes in the page's one context: the grid in a
  buffer of 600,000 pixels, the robot in one of 900,000, and both on the canvas
  at the screen's own sharpness. Where the frames don't hold, the robot's buffer
  drops to 260,000 before the scene gives up moving.
- `robot.ts` is a distance field, marched for each pixel of the robot's box, in a
  chunk of its own: a hero with a photo never asks for it. It takes the grid's
  light on its edges from the grid's buffer.
- `gaze.ts` is where it looks, as plain numbers with no canvas, so its tests read
  them. Until the scene has faded in, the robot holds the still picture's pose.

### The gentle form

Under reduced motion there are fewer and gentler changes, not none.
`useMotionPreference()` returns `gentle`, and `Enhance` passes it to the module
as `mode`. In the gentle form nothing travels, slides or parts while you watch.
What changes is opacity or colour, over `quick` at most. Step buttons replace
playback, and a press still gives feedback. A state the gentle form shows from
the start comes from a `motion-reduce:` class, so it's in the first paint.

Under reduced motion, the clamp in `src/index.css` cuts every CSS animation and
transition to 0.01 ms. It's the safety net for Tailwind's transitions and the
kit's CSS. It doesn't reach Web Animations, so a module owns its gentle form.

Each module has a test that starts it with `mode: 'gentle'` and checks that no
animation changes `transform`. "the diagram, gentle" in
`src/diagrams/__tests__/motion.test.tsx` is the pattern.

### Budgets

The limits live in `scripts/check-bundle-size.mjs` (the entry and the
stylesheet, `npm run size:check`) and `scripts/chunk-graph.mjs` (each lazy chunk,
`npm run chunks:check`). Each route's LCP limit lives in `lighthouserc.json`.
The current figures are in `.tasks/STATE.md`. Two follow from them:

- The entry has little room left, under 1 KB of gzip on CI. A visual's code
  goes in a lazy component, as a demo's does, and code a click needs only
  sometimes loads on intent, as the page transition does. `size:check` prints
  the bytes left: read CI's figure, because a Mac's gzip reads about 120 to 150
  bytes smaller on the entry and about 20 on the stylesheet.
- When a limit trips, build with `--sourcemap` and read what the first page
  carries before raising it. Three times the answer was code that didn't need
  to be there, once a dependency's fallback for an older React
  (`src/lib/use-sync-external-store-shim.ts`).
- Tailwind makes a rule for every class name it finds in a tracked file, prose
  included, so `src/index.css` keeps `.tasks/` and `docs/` out of its scan
  (`@source not`), after the imports, since an at-rule above them stops the
  theme loading. On S27's branch the notes' class names cost the stylesheet
  637 bytes of gzip, 51 rules no code used. A class built at runtime from pieces would have worked only
  while a note named it in full: write each class as a whole literal.
- The stylesheet is near its limit, so scroll-linked motion sets its styles
  inline from its lazy chunk. A page whose first screen is text carries in its
  head the rules its markup uses (`scripts/inline-stylesheet.mjs`), and the
  whole file follows at low priority. The app waits for that file before it
  starts (`src/lib/page-styles.ts`), so a script that runs earlier can't use a
  class the markup doesn't name. Styles for one page go with its chunk, as the
  404 map's do.

### Measuring LCP

Lighthouse's mobile LCP is simulated from the trace it observed, so what it reads
depends on what the paint depended on, not on bytes alone.

- A text LCP counts the document, any linked stylesheet, and the tasks of the
  first parse, layout and paint, along with any request one of those tasks
  handled. A picture LCP counts every request that started before the paint.
- In the simulation every request starts after the document has finished. A
  document past 14.6 KB gzip, the first round trip, costs one round trip more,
  150 ms. That is why a text page carries its styles and a picture page
  links the file.
- A character our fonts lack, such as the ribbon's "✦", sends the browser through
  the system's fonts before the first paint: about 20 ms in Lighthouse
  (2026-12-19). Name the fonts that have it after ours in `font-family`.
- Before changing anything for LCP, read which requests finished before the
  observed paint (`lcp-breakdown-insight`, the trace), and test a guess by
  blocking a request in five runs.
- Compare the LCP element before and after a change, not only the number. A
  layout change that brings a picture into the first screen (412 × 823 on the
  mobile preset) makes it the LCP, and the picture then reads every request
  before it: a map tile reads the whole page's code. Its way down is a picture
  that needs no code, not a preload or a preconnect.
- Compare two builds on one server, interleaved. The estimate moves in steps of
  one round trip, and identical files read 2853 and 3004 ms on two servers.
- A text LCP painted in the first frame reads as the FCP only when the trace
  puts both in the same frame. Lighthouse before 13.8 asked for equal
  timestamps, and Chrome's FCP stamp could land 1 µs early, so about one run
  in fifteen read 2.5–3 s with the FCP unchanged (2026-12-14). When one run
  jumps and its FCP holds, compare `observedFirstContentfulPaintTs` with
  `observedLargestContentfulPaintTs` in its `metrics` audit.

### Checking motion

1. Build what Vercel ships, after `npm ci`:
   `VITE_CMS_URL=https://cms.norav.dev npm run build`. Then run
   `npm run size:check`, `npm run chunks:check` and `npm run prerender:check`.
2. Serve it with `site-built` from `.claude/launch.json`. The server can die
   without a word, so before each run check that
   `curl -s -o /dev/null -w '%{http_code}' localhost:4173` reads 200.
3. Run `npm run motion:check -- --paths /,/ru/` with the pages the change
   touches. It reads each page at 1440, 1024, 375 and 320 px, with reduced
   motion off and on, in headless Chrome. Run it again with `--hold-ms 3000`,
   which holds back every `/assets/motion-` request, or what `--hold` names,
   such as `/assets/diagrams-`. It fails on a console error, on sideways
   scroll, when anything on the first screen moves between its two reads, or
   when a drawing's label is wider than its box in the web font. The rest of
   each line is yours to read:
   - `lcp` on `/` and `/ru/` is the robot's still picture at 1440 and 1024 px and
     the paragraph under the H1 at 375 and 320.
   - `shifts` are what `main`'s build gives under the same command.
   - `chunks` lists the motion, diagram and WebGL chunks fetched, and any
     chunk `--hold` names, and names none at a width where the visual is
     hidden, or where it's further down than `Enhance` looks.
   - `held at the first read: 1` shows the chunk was really held.
   - `drawing` names each drawing shown and its layout, and counts the
     animations still running at the last read.
   - A live demo counts as one box, its stage (`[data-demo]`): the blueprint
     and the widget draw different elements, so only the stage has to hold
     still. `--hold Widget-` reads the blueprint while the widget's code waits;
     the demo's own chunk, such as `--hold /assets/proof-`, reads the
     prerendered page with no script for that section.
   `motion:check` reads the first screen only. For a picture further down,
   such as a work card's, put a few lines of Node in front of the preview
   that hold the picture's path for a few seconds and pass the rest through,
   open the page through it in the browser pane, scroll to the picture, and
   compare every box's top and height before and after it arrives, with a
   buffered `layout-shift` observer running.
4. Look at the screenshots it writes, in both forms, and at a frame in the
   middle of the motion if it matters.
5. Run Lighthouse, `npx -y @lhci/cli@0.17.0 collect`, on the same pages: the
   mobile preset, three runs each, with `cms.norav.dev` blocked as in
   `lighthouserc.json`. That file starts its own server on the port
   `site-built` holds, so collect with a copy in a scratch folder that keeps
   its `settings` and drops `startServerCommand`. Compare the medians with the latest baseline in
   `STATE.md`. Each report names its LCP element in `lcp-breakdown-insight`.
6. Review the motion code with the `review-animations` skill, and record the
   results in the PR.

A box held for text that fills in after hydration
is measured with the longest text each input can give, not the Mac's: set the
reader's zone with CDP's `Emulation.setTimezoneOverride` (a half-hour zone such
as `America/St_Johns` gives the longest gap) and compare the box's height with
its `min-height` at every width, in both languages (S29).

A check that needs lazy images, a hover or keyboard focus runs over CDP in a
Chrome from `launchChrome()` in `scripts/devtools.mjs`, not in the browser
pane, which loads no lazy image while hidden. Turn on
`Emulation.setFocusEmulationEnabled`, or headless Chrome fires no `focus`.

Without Chrome at its usual macOS path, pass `--chrome`. By hand, DevTools has
each piece: Rendering emulates `prefers-reduced-motion`, Network blocks or
throttles a chunk, and Performance shows layout shifts.

## Refactored examples

The section heading — the idiom that appeared thirteen times, three ways:

```tsx
// before
<h2 className="text-3xl md:text-5xl font-bold text-white leading-tight mt-3 mb-4">
// after
<h2 className="font-display text-heading-large font-black text-tertiary-ink mt-3 mb-4">
```

A card surface:

```tsx
// before
<div className="rounded-2xl border border-white/[0.06] bg-gradient-to-br from-white/[0.03] to-transparent
                hover:border-crimson-500/20 hover:shadow-[0_0_40px_-12px_color-mix(in_srgb,var(--color-crimson-500)_15%,transparent)]">
// after
<div className="glass rounded-xl">
```

A label and a status badge:

```tsx
// before
<span className="font-mono text-xs text-white/40 uppercase tracking-wider">Status</span>
<span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Fresh</span>
// after
<span className="type-label text-tertiary-ink/40">Status</span>
<span className="bg-status-success/20 text-status-success border border-status-success/30">Fresh</span>
```

A categorical colour that was a status colour by accident:

```tsx
// before — four categories, four Tailwind hues, none of them the brand's
Electronics: 'from-blue-900/40 to-blue-800/10',
Sports:      'from-emerald-900/40 to-emerald-800/10',
// after — the two accents and the neutral; the difference is the hue, not a fourth colour
Electronics: 'from-secondary-900/60 to-secondary-800/10',
Sports:      'from-secondary-700/40 to-secondary-900/10',
```

S31 went one step further: the tiles' words name the category, so every tile
takes one quiet surface (`PRODUCT_ART` in `blueprints/layout.ts`) and coral
leaves the catalogue.

Where a class cannot reach — canvas, WebGL, SVG attributes, a library that
wants a resolved colour:

```tsx
fill="var(--color-tertiary-ink)"                       // SVG: the variable is fine
fontFamily="var(--font-mono)"
```

## Building a new component

1. **Colour is a role, never a value.** Ask what the thing *is*: brand emphasis
   → `primary`; supporting or categorical → `secondary`; surface, text, line,
   disabled → `tertiary`; a state the reader must read → `status`. If none
   fits, it is `tertiary`.
2. **Neutral alphas mix from ink.** `text-tertiary-ink/60`, not `text-white/60`
   — the former follows a light theme, the latter vanishes on it.
3. **One primary per view.** If two things are primary, one of them is
   secondary.
4. **Status is not decoration.** Green because it is *done*, never because
   green looks nice next to the amber one.
5. **Size from the scale, family from the size.** Heading sizes take
   `font-display font-black`; body sizes take the default `font-sans`;
   numbers and labels take `font-mono`. Never `leading-*` or `tracking-*`
   next to a display size.
6. **Labels are `type-label`** plus a tone. Not five utilities.
7. **No hex, no font name.** In a class, a style object or an SVG attribute.
   The two exceptions above are the whole list; a third needs a comment that
   explains why it is content, not palette.
8. **A button is one of `ui/button.ts`'s, a card is `glass`.** "Metal and
   glass" says which.
9. **Read the token where a class cannot reach.** `readToken` /
   `useThemeColor` from `@/content/theme` for canvas.

`npm run lint` enforces 1, 2, 5, 6 and 7: an off-system class, size, weight,
hex or font name is an error with the rule to follow in the message. It reads
every string and template under `src/`, not only a `className`, so a class in
a data map or a default prop is held to the same rules. The stylesheet
enforces the rest by omission: a class that is not in the system compiles to
nothing. `src/__tests__/colour-classes.test.ts` turns that into a failure. It
compiles every colour class Tailwind finds in `src/` and fails on any that
produces no rule, a mistyped role or a step that doesn't exist included.
`src/__tests__/dead-classes.test.ts` does the same for every class the source
puts on an element, read from the code itself. A class passes if the
stylesheet or an imported stylesheet has a rule for it, or if code selects it,
as `useReveal`'s hooks are. Anything else has to be listed in the test with a
reason.

## What this pass changed

- 968 colour utilities moved onto the roles: 573 tertiary, 207 primary, 84
  secondary, 51 status. Seven Tailwind hues (`emerald`, `green`, `amber`,
  `yellow`, `red`, `sky`, `blue`, `violet`) and the gold scale are gone.
- `white` and `black` — 533 uses — became `tertiary-ink` and `tertiary-shade`,
  which is what makes a light theme possible at all.
- 40 hex literals in components became tokens, except the seven that are
  brand marks or content.
- `font-mono` renders JetBrains Mono for the first time; `font-display` renders
  at all. 13 section headings that were set three different ways are one.
- 260 raw Tailwind sizes became the scale; 71 label idioms became `type-label`.

Not touched: `src/components/portfolio-kit/**` and `src/styles/portfolio-kit.css`.
The kit is imported verbatim for re-sync and paints from the physical tokens
through its own thirteen variables, so it follows the theme already; it is
not held to the roles until a section is promoted. S30 deleted both.
