# CMS A5: the translation workflow

Track A, stage 5 of 6. Read `docs/plan/cms-roadmap.md` first. Starts after A4 merges.

## Goal

Russian is a first-class workflow. You can see what is missing or out of date, translate it next to its source, and mark it reviewed. Posts and the profile can be translated too. English stays the source (D13).

## Scope

**The Translations screen**
- [ ] A matrix with pages and their sections, collection rows, posts, the profile and page SEO down the side, and RU across the top.
- [ ] Each cell is missing, stale (with what changed in EN since, from `translation-drift.ts`) or ready.
- [ ] Filters for "needs work", and a count in the nav.
- [ ] A cell opens the item in side-by-side mode.

**Side-by-side mode** in the section editor and the row drawer
- [ ] EN on the left, read-only, with changes since the last review highlighted. RU on the right, editable.
- [ ] Copy-from-EN per field.
- [ ] "Mark as reviewed" sets the translation's status to `ready` and clears stale.
- [ ] Fields with `localized: false` show once.

**Posts in Russian**
- [ ] Posts get the locale switch and side-by-side mode. `post_translations` already holds a locale. Check the CMS's post routes and `post-draft.ts`.
- [ ] The site's `/ru/writing` and the Russian post pages render the Russian post when there is one, and fall back to English as they do now.
- [ ] Check the site's prerender and the sitemap.

**The profile in Russian**
- [ ] Decide from the schema which profile fields are text a reader sees, and make those localized.
- [ ] Keep the published shape valid for version 47 and older restorable versions. A new field is optional, and its absence falls back to English.

The publish dialog's drift warnings are B1's. Link to this screen from them if B1 left a place for it.

## Copy

The Russian text itself is the owner's. Translating an existing post or field and publishing it needs the owner's yes (G3), so this stage builds the tools and publishes no new Russian copy.

## Done when

- Every box is ticked.
- The CMS and site checks pass.
- There are screenshots of the matrix and of side-by-side mode at 1440 and 375 px, from `dev:local`.
- The PR is open with `merge-when-green`.
- When it merges, start A6.
