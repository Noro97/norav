# CMS A4: live preview and click-to-edit

Track A, stage 4 of 6. Read `docs/plan/cms-roadmap.md` first. Starts after A3 merges. This is the stage the owner will see most, so make it feel finished.

## Goal

The page you are editing is shown beside the form, as the real site renders it, and it updates as you type. Clicking a section in the preview opens it in the form.

## Scope

**In the admin**
- [ ] A split view in the page editor: the form on one side and the preview on the other, with a resizable divider.
  - Toggles for phone (375), tablet (768) and desktop (1440) widths, scaled to fit.
  - EN or RU.
  - Open in a new tab.
  - It remembers whether it was open.
- [ ] The preview token lasts as long as the panel is open: it renews itself, and its scope is the page being edited.
- [ ] Posts, collection rows, theme and profile get the same panel, showing the page that renders them.

**On the site** (`src/content/ContentProvider.tsx` and the preview code)
- [ ] An embed mode, turned on only with a valid preview token and only inside a frame whose parent is the CMS's origin.
  - It takes draft content from the CMS by `postMessage`, checking the origin both ways, and re-renders without a reload.
  - On autosave, it gets the full preview snapshot. While you type, it patches the section being edited.
- [ ] Click-to-edit:
  - Each section shows an outline and its block name on hover.
  - A click sends the section's block id, using the existing `blockId` and `data-section`, and the CMS selects that section and focuses its first field.
  - The CMS's selected section is outlined in the preview, and the preview scrolls to it.
- [ ] Embed mode loads nothing extra for real visitors. It is a lazy chunk, and `chunks:check` stays green.

**Headers**
- [ ] `vercel.json` sends `X-Frame-Options: SAMEORIGIN` today, so the CMS can't frame the site.
  - Replace it with `Content-Security-Policy: frame-ancestors 'self' https://cms.norav.dev`.
  - Allow the local CMS origin in development only.
  - Check the CMS's own header in `cms/next.config.ts` for the reverse direction.
- [ ] `site-built` has none of `vercel.json`'s headers. So check framing on the PR's Vercel preview and on norav.dev after the merge.

## Done when

- Every box is ticked.
- The CMS and site checks pass.
- A short screen recording from `dev:local` against the local site shows typing, click-to-edit and the three widths.
- After the merge, the live CMS frames norav.dev. Check this from the owner's browser only if the owner offers. Never screenshot the production admin.
- The PR is open with `merge-when-green`.
- When it merges, start A5.
