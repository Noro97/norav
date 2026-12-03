# The admin previews site paths

**Status:** done, 2026-12-03. Nothing ran on production.

**Origin:** the Tech debt register item "The CMS can't preview a path into the site's public folder", handed over from the session that hid the `user:add` password. Worked through ECC: `ecc:planner`, `tdd-workflow`, `verification-loop`, `/ecc:code-review`, `/ecc:react-review` with `ecc:react-reviewer` and `ecc:typescript-reviewer`, `ecc:security-reviewer` (the change touches the CMS API's CORS helper), then `/ecc:learn-eval`.

## What changed

- **`cms/src/lib/site-origin.ts`**, new: `siteOrigins` and `canonicalSiteOrigin` parse the `SITE_ORIGIN` allowlist. They have no framework imports, so `next.config.ts` can load them. `http.ts` now calls them, with the same behaviour.
- **`cms/next.config.ts`:** `env.SITE_CANONICAL_ORIGIN` is the first `SITE_ORIGIN` entry, or `https://norav.dev`. Next inlines it at build time into the client bundle, which can't read `SITE_ORIGIN`. It has a name of its own because Next inlines `env` keys into the server bundle too, and reusing `SITE_ORIGIN` would freeze the CORS allowlist.
- **`cms/src/lib/media-refs.ts`:**
  - `mediaDisplaySrc` prefixes that origin to a path with exactly one leading slash. `//host` and `/\host` already name a host. References and absolute addresses are unchanged.
  - `mediaThumbnailSrc` holds the repeater-row rule that used to be inline in `BlockForm`, and adds site paths to it.
- **`cms/src/components/BlockForm.tsx`:** row thumbnails use `mediaThumbnailSrc`. `MediaField` covers the share image (via `PageSettings`), Lab posters and case-study figures, and `PostsEditor`'s cover goes through `mediaDisplaySrc`. Both pick the change up unchanged.
- **`cms/DEPLOY.md`:** the build also reads `SITE_ORIGIN`, so changing it takes a redeploy.

## Decided without asking (D22)

- **The canonical entry, not `localhost:5173`, in local development.** The local admin then needs no site dev server, and Vercel preview builds of the CMS still show real files. The cost: a file added to `public/` on a branch previews only after it's deployed.
- **Build-time `env` rather than passing the origin down through props.** It keeps `mediaDisplaySrc` a pure function with four unchanged callers. A change to a Vercel environment variable needs a redeploy anyway.
- **No guard for `/api/…` paths.** The CMS stores absolute URLs for its own files, and a reference turns into its redirect before the path rule runs.

## TDD evidence

| Stage | Commit | Evidence |
| --- | --- | --- |
| RED | `8a22fd8` | 3 of 8 failed: `/og/work.png` came back unprefixed with the default and with an explicit site, and `mediaThumbnailSrc` didn't exist |
| RED | `38125c7` | The suite couldn't load `../site-origin`, which didn't exist yet |
| GREEN | `c94f594` | `media-refs`, `site-origin`, `http` and `post-html`: 27 of 27. Then the whole CMS: 18 files, 124 tests |

## Review

No reviewer found anything CRITICAL or HIGH.

| Finding | From | Severity | Done |
| --- | --- | --- | --- |
| The origin is frozen at build time, and a missing `SITE_ORIGIN` at build falls back to production without a word | TypeScript, security | MEDIUM, LOW | `DEPLOY.md` and the `next.config.ts` comment say so. The fallback is the right address |
| `.pdf?v=2` is still drawn as an image | TypeScript | MEDIUM | Left: the old rule had the same gap |
| Typing a path requests each prefix from norav.dev | React | LOW | Left: harmless, and it used to hit the admin instead |
| `key={index}` in repeater rows | React | LOW | Left: unchanged by this diff |
| A schemeless `SITE_ORIGIN` entry would give relative previews | TypeScript | LOW | Left: the same as the old parsing |

## What `/ecc:learn-eval` kept

- **`CLAUDE.md`:** the GateGuard rule, on its second time in `RETRO.md`: facts written before the call don't count, and in a batch only the first edit of each file is refused, so resend just that one.
- **`RETRO.md` Tool notes:** `form_input` and React selects; an old worktree's embedded database; what an empty console means for the CMS's dev server.
- **No skill and no auto-memory entry.** The memory entry about `dev:local` blanking the deploy hook still matches `cms/package.json`.

## How it was verified

- `npm --prefix cms run typecheck`, `npm --prefix cms test` (19 files, 145 tests, rebased on `main` with #162) and `npm --prefix cms run build`, which lints.
- The built output has no `SITE_CANONICAL_ORIGIN` left: Next replaced it with the literal. Server routes still read `process.env.SITE_ORIGIN` at runtime.
- **The admin, on `dev:local`,** at desktop width and at 375 px, signed in as a test account on the embedded database:
  - The Lab entry's poster `/assets/lab/camera-v1.webp` loaded from norav.dev.
  - A share image typed as `/og/work.png` previewed at 1200 px wide. It was cancelled, not saved.
  - On a Case study section added for the check, a figure typed as `/assets/case-studies/norav/validation-v1.webp` previewed in the field and in the row thumbnail, 1600 px wide. The section was removed afterwards.
  - There was no horizontal scroll at 375 px.
  - After a reload, the console held only Next's dev-mode React DevTools notice: no errors, no warnings.
- **Production:** `curl https://cms.norav.dev/api/health` returned ok. The site is untouched, and the CMS change affects only how the admin draws previews.
