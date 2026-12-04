# Footer link to the Lab

**Status:** in progress, 2026-12-04
**Origin:** the first item of the Tech debt register in `STATE.md`. The owner approved the label "Lab" on 2026-12-04.
**Branch:** `claude/footer-lab-link`

## What

The footer's page links gain "Lab", leading to `/lab/` in the same tab, in English and Russian.

- The footer's page links are the `navigation` collection, so the link is a new entry, written by migration 0044: `external: "/lab/"`, `footerOnly: true`, after Writing.
- `external` held only full URLs, which open in a new tab. A path on this domain that the site doesn't route, like `/lab/`, now renders as a plain `<a href>` in the same tab. A router `Link` would show this site's NotFound, because `/lab/` is the creative-lab project, served by a rewrite.
- Russian says "Lab", as the home page's teaser does («Открыть Lab»). The path stays `/lab/` on `/ru`: the Lab is English only.

## Found on the way: a plain `<a>` wasn't enough

`useRouterLinks` (`App.tsx`, on `<main>` and on the footer's wrapper) sent every click on a same-origin link without `target` to the router. Clicked on the live site with version 35, on 2026-12-04:
- the home teaser's "Open the Lab" showed "This page does not exist" at `/lab/`;
- the footer's "CV (PDF)" did the same at `/cv`;
- the footer's «Русский» moved to `/ru/about` and kept the English copy.

Every note that said "a plain `<a>` is enough" (S7, S9, the Tech debt entry) was checked on `vite preview`, which has no rewrite. The router now takes a click only when `rendersHere` says this app can draw the address in the language it holds (`src/content/address.ts`). Anything else loads from the server: the Lab, the CV, the other language, and a real 404.

## Verification

- Tests first: the navigation hook, the footer, the menu, and a schema-test block for 0044.
- `npm ci`, then `tsc`, lint, test, build, `size:check`, `prerender:check`; the `db` tests; the CMS typecheck, tests and build.
- The built site with version 35 shows no Lab link and nothing else changed. A build with the new entry shows it at desktop and 375 px, in both languages, with an empty console, and the link loads `/lab/`.
- Production through `docs/plan/runbook-publish.md`, then the live footer.
