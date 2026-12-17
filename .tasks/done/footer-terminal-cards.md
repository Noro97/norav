# The footer's terminal, the language switch and the work cards (2026-12-17)

The owner's list of 2026-12-17, from screenshots of the live site.

**What changed.**
- The terminal's button sits under "CV (PDF)" in the footer's "Reach me" column, and the bottom row it had is gone. The terminal opens as a native modal `<dialog>` in the middle of the screen. It looks like a desktop terminal: a title bar with three lights (the red one closes it), a black screen and a status line. Escape, the red light or a click on the scrim close it, and focus goes back to the button. The input draws no orange focus ring. Its styles are in `terminal.css`, in the terminal's chunk. `terminalCloseLabel` is no longer drawn.
- The language switch is a two-way EN/RU control in the menu and the footer. The current language is filled, and a screen reader hears each language's own name.
- Case cards: the screenshot takes 9 of 20 parts and the words 11, with a larger title and sentence, so the two stand about as tall as each other (356 px and 238–292 px at 1440). A new optional work-list setting, `pictureSide`, puts the pictures on the left (the default), the right, or each in turn. The CMS shows it under Layout when the list draws cards. A list saved before it publishes unchanged.
- The demo tiles no longer pick up the case cards' two columns, a bug when a tile had a picture (FilterGraph, MerchForge). Each tile is its picture, then its title, words, stack and link.
- Migration 0075 hides the home page's four claims, which link to /about and to the unpublished /work/proof. The block is kept, so the CMS can show it again.

**Reviewed.** The React review found nothing critical or high. Fixed from it:
- The switch's accessible name now holds the visible code.
- The dialog no longer runs past the screen between 640 and 928 px.
- A drag let go over the scrim no longer closes it.
- The red light has a 32 px target.
- Focus comes back to the button in Safari.
- `alternate` passes over diagram cards.

The migration review found no problems.

**Checked.** tsc, lint, the site's tests (1687), the build, `size:check` (CSS 55 bytes of gzip left), `chunks:check`, the content-schema tests (361), the CMS's typecheck and tests (694), and the schema tests (531). `/`, `/work` and `/ru/work` at 1440 and 375 px: the cards, the right side by hand, the tiles, the switch, the footer and the terminal, with a clean console apart from the local CMS that wasn't running.

**Left.**
- Done: 0075 released as version 63 on 2026-12-17 by the runbook. The rehearsal and production dry runs matched (92 changes, checksum 36c2eece…), and the snapshot PR bakes it in.
- The terminal's output isn't announced to a screen reader. A live region would read out `ScrambleText`'s frames, so it needs the plain text beside the effect. This was already so before.
- If the footer remounts while the terminal is open, `terminalOpen` stays true.
