# Yerkir shows the site as it is live now

**Status:** 2026-12-28. The owner asked for new screenshots of Yerkir. The redesign the case showed as work in progress is live on yerkir-real.com, with another home page. They saw the new screens with their captions and said yes. Released as version 96.

**Changed.** Migration 0112: the live home page, the search and a property's page, at desktop and phone width, in place of the old home page; the CRM's list stays, since its code has not changed. The same home page is on Yerkir's cards on `/` and `/work` and in the picture shown where the case is shared. D3 says where the screens come from.

**How the screens were made.** From the public site in English at twice the size, with reduced motion and the agency's phone number blurred. Listings are the site's own public ads.

**Checked.** Schema tests with a block for 0112, the site's tests, type check, lint, build, sizes, chunks, prerender, and the pages at 1440 and 375 px in both languages. A security review of the migration had four findings, all fixed. The rehearsal and production gave the same 40 changes and the same checksum.

**Good to know.** A Russian figures list should hold words alone: a picture named there wins over the English one, and a later change of the English picture would not reach `/ru`.

**Left.** A real phone has not been tried by a session.
