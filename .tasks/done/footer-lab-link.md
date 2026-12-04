# Footer link to the Lab

**Status:** done, 2026-12-04. Version 36 is live with the link, and 0044 is on production.
**Origin:** the first item of the Tech debt register in `STATE.md`. The owner approved the label "Lab" on 2026-12-04.
**Branch:** `claude/footer-lab-link`, PRs #165 (code and migration) and the snapshot PR that closes this file.

## What

The footer's page links gain "Lab", leading to `/lab/` in the same tab, in English and Russian.

- The footer's page links are the `navigation` collection, so the link is a new entry, written by migration 0044: `external: "/lab/"`, `footerOnly: true`, position 6750, after Writing's 6500. 7000 belongs to the hidden Automation entry, and a tie leaves the order to chance.
- `external` held only full URLs, which open in a new tab. A root-relative path now loads in the same tab (`NavItem.newTab` in `src/content/navigation.ts`). `//host`, `/\host` and a slash followed by a tab or newline still count as another host, because browsers read them that way.
- Russian says "Lab", as the home page's teaser does («Открыть Lab»). The path stays `/lab/` on `/ru`: the Lab is English only.

## Found on the way: a plain `<a>` wasn't enough

`useRouterLinks` (`App.tsx`, on `<main>` and on the footer's wrapper) sent every click on a same-origin link without `target` to the router. Clicked on the live site with version 35, on 2026-12-04:
- the home teaser's "Open the Lab" showed "This page does not exist" at `/lab/`;
- the footer's "CV (PDF)" did the same at `/cv`;
- the footer's «Русский» moved to `/ru/about` and kept the English copy.

Every note that said "a plain `<a>` is enough" (S7, S9, the Tech debt entry) was checked on `vite preview`, which has no rewrite. The router now takes a click only when `rendersHere` says this app can draw the address in the language it holds (`src/content/address.ts`). Anything else loads from the server: the Lab, the CV, the other language, and a real 404. `resolveSlug` moved there from `App.tsx` unchanged, so the page and the hook ask the same question.

## Verification

- **Tests first.** Navigation, footer and menu failed 6 times, because a path opened a new tab. The schema block failed 3 times on an empty 0044. `rendersHere` failed 3 of 6 against route-everything. `useRouterLinks` failed on `/lab/` and `/cv`.
- **Checks, Node 20:** `tsc`, lint, 465 site tests, build, `size:check` (JS 322.3 of 323 KB, 105.2 of 106 KB gzip), `prerender:check`; 248 `db` tests; the CMS typecheck, 151 tests and build.
- **Built site, version 35:** the teaser's Lab and the footer's CV load as documents, both languages' switches load the other language whole, and Work, Работы and a kit link still route. The console was empty before every click.
- **Reviews:** `/ecc:code-review`, `/ecc:react-review`, and `ecc:security-reviewer` on the migration. Fixed: whitespace after the slash, the hook's wiring untested in `App` (the hook now reads `useContent` itself), a comment that claimed more than the code did, a test helper written twice (`src/test/followed.ts`), and trailing-slash cases.
- **Production, by `docs/plan/runbook-publish.md`:**
  - after #165 merged, on norav.dev with version 35: "Open the Lab" opens the Lab, the footer's CV opens the PDF, «Русский» loads `/ru/about` in Russian;
  - backup at version 35, then a rehearsal on a private Postgres: 0044 applied, and the dry run showed 2 lines, the `lab` entry in `en` and in `ru`;
  - #166 merged in between and changed publish, so the production dry run was the check that it changed nothing else. With UUIDs masked it matched the rehearsal line for line;
  - 0044 on production, then version 36, checksum `ea094787cd37`, `rebuild: not_configured` as expected;
  - live, at 1440 and 375 px, in English and Russian: Lab after Writing (Заметки), no `target`, nothing wider than the viewport, an empty console, and a click loads `/lab/` from the server. The bundle baked version 35 until this PR, so Lab appeared once the provider swapped in version 36.
- **Not done:** the backup `norav-content-2026-12-04-lab.dump` is still on the Desktop. Deleting it was refused, so it's in the owner's open items.

## Process notes

- This session ran in a worktree whose isolation refuses git in the main checkout, so `git pull` there (runbook step 1) came from the session that started it, after the owner's yes.
- The live footer check had to wait for the Lab link: a page that has gone network-idle still shows the baked version until the provider's idle-time check swaps in the newer one.
