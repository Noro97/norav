# CMS A2: field kinds and the Composer block

Track A, stage 2 of 6. Read `docs/plan/cms-roadmap.md` first. Starts after A1 merges.

## Goal

A block can declare the fields that the best CMSes offer. The admin renders each one well, and the site renders what it stores. The Composer block lets the owner build a new section from parts in the CMS, with no code.

## Scope

**New controls in `FormControl`** (`packages/content-schema/src/define-block.ts`), rendered by `BlockForm`:
- [ ] `richText`:
  - Inline only: bold, italic, link, line break.
  - Stored as a small safe subset that publish checks with an allowlist.
  - The site renders it as React elements, with no `dangerouslySetInnerHTML`.
  - Plain text stays valid `richText`, so an existing field can switch with no content migration.
  - Links go through the existing `linkTarget` rule.
- [ ] `link`: a label and an href checked by `linkTarget`, with a page picker for site paths and the anchors on that page.
- [ ] `date`, `color` (hex, with a contrast hint against the ground) and `slug`.
- [ ] `tags`, a multi-select with an optional fixed list.
- [ ] `reference`: pick a post, a collection row or a page, stored by id and resolved at publish.
- [ ] `gallery`: several media items, each with its own alt text and caption per locale.
- [ ] `media` with `accept: 'image' | 'video' | 'document'`.

**Field rules**
- [ ] `required` and `maxLength`, read from the Zod schema where it has them, with counters.
- [ ] `min`, `max` and `step` for numbers.
- [ ] `when`: show a field only when another has a given value.
- [ ] `width: 'half'` for two fields side by side.
- [ ] Errors appear at the field before publish, not only in the publish dialog.
- [ ] A section's anchor (`anchorId`) is editable in its settings, with the uniqueness error shown inline.

**Composer** (a new block type, `composer`)
- [ ] A section made of a repeater of typed parts:
  - heading, rich text, image, gallery, quote, stat row, button row, card grid, two columns;
  - each part has its own fields, and parts nest one level, inside two columns.
- [ ] Layout settings: width, alignment, spacing and background (ground, raised, coral field). Nothing glows, and coral is for actions only (D5).
- [ ] It renders in comp B on the site, at 375 to 1440 px. A lazy part, such as a gallery's lightbox, stays off the first page (`chunks:check`).
- [ ] Add it to the registry with tests, and to `AddSectionDialog` with a short description. Don't place one on a published page: that needs copy and the owner's yes (G3).

**Safety**
- [ ] Add a schema test: every `form` path exists in the block's Zod schema and the other way round, for every registered block and collection.
- [ ] Version 47 and every restorable version still validate.
- [ ] `size:check` and `chunks:check` pass.

## Done when

- Every box is ticked.
- The CMS and site checks pass.
- There are screenshots of each new control and of a Composer section built in `dev:local` and previewed on the local site at 1440 and 375 px.
- The PR is open with `merge-when-green`.
- When it merges, start A3.
