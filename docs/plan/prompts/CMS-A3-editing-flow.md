# CMS A3: the editing flow

Track A, stage 3 of 6. Read `docs/plan/cms-roadmap.md` first. Starts after A2 merges.

## Goal

Editing feels like a modern tool:
- nothing to remember to save;
- things move by dragging;
- anything is one keystroke away;
- a mistake can be undone.

## Scope

**Autosave and recovery**
- [ ] Autosave a section about 1.5 s after typing stops, and each dirty locale with it. The status reads "Saving…", then "Saved 12:03", and on failure "Not saved: offline, kept on this device".
- [ ] Unsaved drafts are kept in `localStorage` by page, section and locale. After a crash or a reload, a banner offers to restore or discard them.
- [ ] "Save all" covers every dirty section, and ⌘S runs it.
- [ ] Posts, collection rows, theme and profile autosave the same way. A post's TinyMCE body counts too.

**Ordering**
- [ ] Sections, repeater rows and collection rows can be dragged. Use native HTML5 drag and drop: no new dependency.
- [ ] Each one also has a keyboard path, Alt+↑ and Alt+↓, with a live region announcing the new position.
- [ ] One request per drop, with no reload.

**Copying**
- [ ] Duplicate a section, on the same page or another, and a repeater row and a collection row.
- [ ] "Copy from EN": the whole section into the locale on screen, or one field. It marks the copy stale until it's edited.

**Finding**
- [ ] The ⌘K command palette:
  - goes to any screen, page, section, post, collection row or media file;
  - runs actions: new page, add section here, preview, publish, upload.
- [ ] A content search route searches block and entry text, posts and media names and alt text in both locales. It ranks hits by where they matched and links to the section and field.
- [ ] Shortcuts, with "?" showing them all: next and previous section, add section, preview, publish, save all.

**Undoing**
- [ ] A Trash screen lists soft-deleted sections, rows and posts:
  - each restores to where it was;
  - each can be deleted for good, after an in-app confirm that says this can't be undone.
  - Pages join it in A6, and media in B2.
- [ ] After removing or moving something, a toast offers Undo for about 8 seconds.

## Done when

- Every box is ticked.
- The CMS checks pass, with component tests for autosave timing, recovery, drag reorder (keyboard path) and the palette.
- There are screenshots or a short screen recording from `dev:local`.
- The PR is open with `merge-when-green`.
- When it merges, start A4.
