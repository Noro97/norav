# CMS A2: field kinds and the Composer block

**Status:** 2026-12-14. One PR, no migration, no production step.

**Changed.**
- `FormControl` has `richText`, `link`, `date`, `color`, `slug`, `tags`, `reference` and `gallery`, and `media` takes `accept: 'image' | 'video' | 'document'`. Their values are checked in `packages/content-schema`: `rich-text.ts` (bold, italic, link and line break only, and plain text still passes), `link-target.ts` (zod-free, so the site checks a link as it draws it), `field-values.ts` (references, galleries, tags).
- `form-rules.ts` reads `required`, `maxLength`, `min`, `max` and `step` from each Zod schema, and a test holds every block's and collection's `form` and schema to the same paths both ways. Fields take `when` and `width: 'half'`.
- `BlockForm` draws each kind: a rich text box with B, I and Link (⌘B, ⌘I, ⌘K) and a link editor that picks a page and its anchors, a link's words and address, a colour with its contrast on the ground, tags, a slug made from another field (from the words when it is data), a reference picker, and a gallery with alt and caption per picture. Counters, number bounds and errors show at the field before publish, and a closed row says "Needs a fix". A section's anchor is edited in its settings, with the clash shown inline.
- The Composer block builds a section from nine kinds of part, nested once inside two columns, with width, alignment, spacing and a ground (page, raised, coral). The site draws it in comp B. The gallery's lightbox is a chunk of its own, with its words in it. It is in the registry and in Add section under "Build your own", and no published page places one (G3).
- Publish swaps a card's reference for the item's title, line, address and picture in each language, only at the paths a form declares, and only addresses that pass the link rule. A reference to something unpublished stops the publish with its path. Translation warnings count rich text, link words and gallery captions.
- A part's kind changing drops the fields only the old kind showed, and translation warnings and the words a translation copies skip any such field left in saved content.
- The logo's path coordinates are rounded to tenths, which draws the same pixels at 22, 24, 28 and 120 px and freed 70 bytes of the entry's gzip for the Composer's registry line.
- Merged with B2: `MediaPicker` takes `document` too.

**Checked.**
- `npx tsc --noEmit`, `npm run lint`, `npm test` (127 files, 1486 tests), `npm run build`, `size:check` (194 bytes of entry gzip left on a Mac, about 70 on CI, whose gzip reads about 125 more), `chunks:check` (73 lazy chunks), `prerender:check` (26 routes). The CMS's typecheck, its tests (53 files, 413 tests) and `next build`, and the schema package's tests (18 files, 307 tests).
- 61 earlier snapshots from git history validate the same with this branch's schemas as with `main`'s, and version 47 onwards passes.
- Security, React and code reviews. Fixed: card addresses checked by the link rule, references resolved only at declared paths and only to their own kind, heading levels without skips, the lightbox's focus and arrows, a gallery that fails to load falling back to the file, list caches that no longer go stale, the link editor's label, focus, Escape and Enter, gallery rows keyed and their errors described, a full tags field that keeps focus, and the rich text placeholder after clearing.
- `dev:local` on its own embedded database, signed in as a local test account, with a local page holding two Composer sections, previewed on the local site in English and Russian at 1440 and 375 px with an empty console. The shots are in the shared notes folder under `a2-screenshots`. Date, colour, slug and tags have no field in any block yet, so their shot comes from a Lab form changed for the shot and put back.

**Left.**
- `navigation.external` has no link rule. Cards now drop such an address, but the menu and footer still draw it.
- No block uses `date`, `color`, `slug` or `tags` yet.
- From A1: a translation saves fields still equal to the English.
- The entry has about 70 bytes of gzip left on CI. The next change that adds to it frees room first.
