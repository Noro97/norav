# The Lab in the footer and the menu (2026-12-17)

- The footer's Lab card shows on every page, the Lab's own included. It had left itself out of /lab on purpose; the owner wants the footer the same everywhere. It has no drawing now, only the line and the link.
- The menu lights Lab on /lab and under it. The Lab item is an `external` path (/lab/), so it had no page to match; `useNavigation` now names the page a site path leads to, and a plain link takes `aria-current` and the marker like a route.
- The JS gzip limit is 104.8 KB, the second raise today, with the reason in scripts/check-bundle-size.mjs.
- Checks: tsc, lint, 1689 tests, build, size and chunks. Looked at /lab at 1440 and /ru at 375; the only console errors are the local CMS not running and a view-transition abort when a script changes page.
