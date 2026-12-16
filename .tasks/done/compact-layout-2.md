# Screenshots in a carousel, and case stills open full size (2026-12-16)

Stage 2 of the owner's layout decisions (`.tasks/done/compact-layout-1.md`, merged as norav#267, live at 17:14 UTC).

**What changed.**
- The gallery block's `strip` layout ("Screens from the work." on `/work`) is `GalleryCarousel`:
  - one screenshot at the column's edge, 16:10, no taller than 65% of the screen (`max-w-[min(104svh,82rem)]`), the next one showing;
  - the caption under the picture, linking to the case when the picture has one;
  - a count ("2 / 5") and ← → buttons under it, named "Previous screenshot" / "Next screenshot", «Предыдущий скриншот» / «Следующий скриншот» (the owner's words);
  - CSS scroll-snap moves it for a finger, a trackpad and the keyboard; the script adds the arrows, the count and the arrow keys on the focused list, smooth unless the visitor asked for less motion. Nothing moves by itself.
- A click on a slide or on a case-study still opens the lightbox ComposerGallery already used. Its lazy chunk and fallback moved to `composer/LazyLightbox.tsx` (`useLightbox`, `LazyLightbox`), so three places share it. In a case study, the lightbox steps through the stills and skips the clips.
- `ICON_BUTTON` lives in `ui/button.ts`, shared by the lightbox and the carousel. An arrow at the end is `aria-disabled`, not disabled: a disabled one dropped focus to the page when a strip or a lightbox had two pictures, or under quick presses (found in review; the lightbox had it before). Alt or Cmd with an arrow stays the browser's.
- The gallery's frame and image classes live in `s33/galleryFrame.ts`.

**Checked.**
- tsc, lint, 1679 tests, build, `size:check` (CSS at 77 bytes of gzip left), `chunks:check` (81 chunks).
- On the built site at 1440×900, 1280×720, 375×812 and 375×667, in both languages: an empty console. A slide is 588 px tall at 1440×900 and 468 at 1280×720. The arrows reach 5 / 5, and focus stays on → there, dimmed. The lightbox opens at the clicked picture, in Russian too.

**Left.** The owner's yes on the before/after screenshots, then the merge.
