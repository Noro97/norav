# The Lab opens its exhibits full height (2026-12-17)

- A card opens the exhibit straight into the window: `LabExhibit` is now only the stage, from under the header's bar (measured, with `top-12 md:top-[4.5rem]` before that) to the bottom edge. The title, the line, the link back and the full-screen button are gone; the name stays as an sr-only h1. The three labels stay in the block's schema, unused.
- The Lab's index has the owner's drawing beside its title from 1024 px (`public/assets/lab/lab-index.svg`, viewBox cut to the scene, lazy). Under reduced motion it's `lab-index-still.svg`, the same file with its SMIL taken out.
- QR Tree's poster is a new screenshot of the live exhibit (the version with seasons), written over `qr-tree-v1.webp`. Posters revalidate on every request, so no release was needed.
- Checks: tsc, lint, 1684 site tests, 361 schema tests, build, size, chunks, prerender. Looked at /lab at 1440 and 1024, and /lab/qr-tree at 1440 and 375 with the phone menu open. A reviewer agent found nothing serious; its fixes (a responsive start, measuring the bar, a lazy drawing) are in.
- Left: a drag or wheel the exhibit doesn't consume can scroll the page down to the footer; worth a try on a phone with globe or black-hole. The SMIL drawing loops with no pause control (the owner's drawing; reduced motion gets the still).
