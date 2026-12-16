# One list for the menu and the footer, and icons for the contacts (2026-12-16)

The owner asked for this through the hub. Merge waits for his yes.

**What changed.**
- **Navigation.** The menu at the top and the footer's «Pages» now render the same `navigation` collection. The site no longer reads a row's `placement` or `footerOnly`, so the header gains Writing and Lab. Saved rows keep both fields, and the admin form no longer shows the choice. No migration and no release were needed.
- **Language switch.** It reads «Русский» / "English" in both places.
- **Phone header.** Below 768 px the items move into a panel behind a 44 px menu button. Escape closes the panel and returns focus to the button, and the panel closes when you go to another page.
- **Contacts.** Email, GitHub, LinkedIn and Telegram come from Settings → Profile (`src/content/contacts.ts`) on the footer, the Contact block and About. Only the footer draws them as icons: inline SVG (`ContactGlyph`), 48 px squares, named by their labels, with a native tooltip.
- **CV** stays a text link.
- **Blocks.** `site_footer`, `contact_cta` and `about` keep `socials` and `email` in their schemas, so saved content stays valid. Their forms no longer show those fields; `unedited` says why.
- **Entry size.** On main the entry had 45 bytes of gzip left, and the header's panel needed about 0.9 KB more. The menu button draws its own two glyphs instead of lucide's, and a post (`/writing/<post>`) loads in a chunk of its own: `main.tsx` fetches it before hydrating a post. The limits are unchanged; the hub said raising them needs the owner (G7).
- **New labels.** `nav.menu` is the button's accessible name: "Menu" / «Меню». It is not visible text.

**Checked.**
- tsc, lint, the site tests (1268), content-schema, the CMS typecheck and tests (694), the build, `size:check` (220 bytes of JS gzip and 73 of CSS left locally; CI measures about 130 bytes more JS) and `chunks:check`.
- Header at every 5 px from 375 to 1600 in EN and RU on `site-built`: nothing wraps or overflows, the bar is 49 px tall, and the row shows from 770 px.
- Before/after shots at 1440 and 375 in EN and RU, with an empty console.

**Left.**
- The owner's yes, then the merge.
- Not checked: Safari and Firefox, and a real phone.
