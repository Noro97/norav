# CMS B2: the media library

Track B, stage 2 of 5. Read `docs/plan/cms-roadmap.md` first. Starts after B1 merges.

## Goal

The library is somewhere you can find, describe and look after every file. Alt text is real, crops respect a focal point, and nothing used anywhere can vanish unnoticed.

## Scope

**Describing a file** (the drawer in `MediaDetails`)
- [ ] Alt text per locale, with a new `PATCH /api/admin/media/[id]`. Today upload sets it to the file name and nothing can change it.
- [ ] Caption per locale.
- [ ] Source and licence. D12 asks that every 3D model and generated image records where it came from.
- [ ] Display name.
- [ ] Info: dimensions, size, type, upload date, and "used by".
- [ ] Publish:
  - An image placed in content with no alt text in a published locale is a warning in the publish dialog. It is not a block, so today's content still publishes.
  - The post editor uses the real alt, not the file name (`PostBodyEditor.tsx:137`).

**Focal point**
- [ ] Click on the image to set a focal point. It is stored on the media row through a migration.
- [ ] Publish adds it where it resolves `media:<id>`, as figure sizes are added today.
- [ ] Site components that crop an image use it as `object-position`: the cards, the tiles, the share image, and the Composer's parts if A2 is merged.
- [ ] A missing focal point means the centre, which is today's look.

**Finding**
- [ ] Tags, through a migration, with filtering by tag.
- [ ] Server-side search over name, alt, caption and tags.
- [ ] Pagination past the current 200 cap.
- [ ] Sort by date, name and size.

**Bulk**
- [ ] Multi-select, then tag, move to trash or download.
- [ ] An upload queue for many files, with progress and a retry per file.

**Looking after**
- [ ] Media trash: soft-deleted files with restore, inside the retention window (`media-retention.ts`). Link it from A3's Trash screen if it exists.
- [ ] Usage tracking covers `pages.seo.ogImage` and settings (the profile). Fix `content-references.ts`, so deleting a share image or the portrait warns first.
- [ ] Replace keeps its references and asks with A1's in-app confirm.
- [ ] "Unused" lists files no draft and no restorable version uses, and moves them to trash in one step.
- [ ] A video picks its poster from the library.

## Done when

- Every box is ticked.
- The CMS, site and schema checks pass.
- The migration ran on production through the runbook, after messaging Track A.
- There are screenshots of the library, the drawer, the focal point and bulk actions at 1440 and 375 px, from `dev:local`.
- The PR is open with `merge-when-green`.
- When it merges, start B3.
