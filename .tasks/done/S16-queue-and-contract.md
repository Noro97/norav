# S16: The queue and the contract

**Status:** done, 2026-12-08. 0046 on production, version 38 live. Code in #176, merged as 6b4b23a; snapshots in the PR that moves this file.
**Origin:** `docs/plan/prompts/S16-queue-and-contract.md`. `start_session` isn't available in the VS Code extension, so the owner asked S15's conversation to run it, in its own worktree.
**Branch:** `claude/s16-queue-and-contract`, from `main` at e14e6c6 (PR #174).
**Production at the start:** 45 migrations, version 37, published 2026-12-08 15:39 UTC (`api/health`).

## What's being done

1. Proof App's diagram, `judging-queue`: at first and now, side by side. At first, one request waits for Gemini and Supabase cuts it off with HTTP 546. Now, a pending row, a trigger, a pgmq job, a worker, Gemini, the verdict over Realtime, and polling when Realtime drops. Buttons: Before, After, Drop Realtime.
2. Nova Prism's diagram, `api-contract`: the contract in the middle, 70 operations and 25 events, the API's routes registered from it, and the test that calls every operation. "Add a route outside the contract" is refused at the contract.
3. The kit, only where these need it: a line to a node through the lane, a node that is down, and a run that carries on after a loss.
4. Migration 0046 in the code PR: each study's `diagram` in its English row and `diagramCaption` in both, only where unset.
5. The code PR without the label, the owner's copy review (G3), the merge, the publish and the snapshot PR.

## How it'll be verified

- Tests first for the kit's additions, both specs against the registry's checks in both languages, and the motion's full and gentle forms on a run that carries on after a loss.
- `tsc`, lint, tests, the Vercel-like build, `size:check`, `chunks:check`, `prerender:check`; `npm --prefix db test`; the schema and CMS tests and builds, since `DIAGRAM_IDS` is shared.
- Version 37 renders as before: no drawing on either page.
- With 0046's content patched into a local build: both pages' prerender holds the whole drawing; `motion:check` on `/work/proof`, `/ru/work/proof`, `/work/nova-prism` and `/ru/work/nova-prism` at 1440, 768, 375 and 320 px, reduced motion on and off, plain and with the diagrams chunk held 3 s.
- Russian labels at 320 and 375 px; `/ecc:code-review`, `/ecc:react-review`, and `ecc:security-reviewer` for the migration.

## Done so far

- The kit:
  - `EdgeSpec.around`: a line to a node through the lane right of the drawing, for Proof's poll back up the column.
  - `down` can name a single step; its `Cut` takes the node's radius.
  - `ScenarioSpec.resume`: the packet fades where it was lost and shows again where the fallback starts; the gentle form steps on through it.
  - Every cross now sits where its packet is stopped, on the border it arrives through (`stoppedAt` in `layout.ts`), for a refusal as for a loss.
  - A new layout test keeps lines off each zone's name and the name inside its zone, in both languages.
- The diagrams: `judging-queue` and `api-contract`, with EN and RU words, in `registry.ts` and `DIAGRAM_IDS`. The CMS select lists both.
- Migration 0046 and its test block. `ecc:security-reviewer` found nothing CRITICAL or HIGH. Two cases were added from its LOW findings: a drawing chosen before the run is kept, and a deleted case study is left alone.
- Checks:
  - Site: 767 tests, `tsc`, lint, the Vercel-like build, `size:check`, `chunks:check` (diagrams 2.1 of 12 KB gzip) and `prerender:check`.
  - Schema: 267 checks. CMS: typecheck, 165 tests and the build.
  - Version 37 renders as before.
  - With 0046 patched into a local build:
    - the prerender holds both full drawings;
    - `motion:check` on Proof, Nova Prism and norav in EN and RU, at four widths, with reduced motion on and off: 48 of 48, plain and with the chunk held 3 s.
- `/ecc:code-review` approved, with two LOW notes. `/ecc:react-review` found nothing CRITICAL or HIGH. Its fixes: `marks()` names a missing line, `Cut` asks the spec whether an id is a step, and the tests read a cross's centre from its stroke.

## Published

- After #176 merged and both Vercel projects had deployed it, `health` read 45 migrations and version 37: the rollback point.
- A content backup went to the Desktop, `norav-content-2026-12-08.dump`, without accounts, sessions or the audit log.
- Rehearsal on a private Postgres restored from it: 0046 applied, and the dry run showed 8 lines, `diagram` and `diagramCaption` on both case studies in both languages, the approved copy, checksum `06c75cf76488…`.
- On production: 0046 applied, the dry run identical to the rehearsal's but for `pg`'s SSL notice, and version 38 released at 18:12 UTC with that checksum. `health` and the manifest read 38. `rebuild: not_configured`, as expected, so the snapshot PR rebuilds the site.
- The snapshot PR's Vercel-like build prerenders all three drawings, in both languages; 767 tests, `size:check`, `chunks:check` and `prerender:check` pass.
- After #177 merged as d8a3975 and Vercel deployed it, `health` read 46 migrations and version 38. Signed out on norav.dev, the four pages carry their drawing and caption in the prerendered HTML. At 1440 px the wide drawing shows and at an emulated 375 px the narrow one, in both languages. Every button plays to its outcome, said in the page's language, nothing scrolls sideways and the console has no errors. Drop Realtime ends with its cross on Realtime's border, and the route outside the contract on the border of 70 operations.
- `measure:live`, two reads: `/` 0.98 and 0.94 s, `/ru/` 1.02 and 1.01 s, past the 1.0 s line. S16 didn't change the home page: CI's `[size]` line reads the same entry, 318.5 KB and 103.5 KB gzip, on PR #175 before S16 and on #176 and #177, and `index.html` is 106.85 kB on all three. The 2026-12-07 audit read `/ru/` at 1.05 and 0.97 s, so this is the live spread around the line.
- Once, right after loading `/work/nova-prism`, the tab stood on `/contact`. Two more loads didn't repeat it, and nothing in `src/` navigates without a click.
- The backup went to the Trash.

## Decided

- **A refusal's cross moved from inside the node to its border.** At 320 px the old cross overlapped "70 operations" by 3 px (EN) and "70 операций" by 1 px (RU). The narrow drawing is already at its 272 px limit, so the node can't widen. One rule now places every cross, and none can land on a name. This also changes the live "Invalid block" run on /work/norav: its cross now sits on Validate's border.
- **The Proof caption doesn't repeat decision 01's title.** The drawing sits between the Problem and the decisions, so "Judge the video on a queue, not in the request" follows it.
- **The arrow from "25 events" to Socket.IO stays.** The page says one typed file "describes all 25 Socket.IO events". Registration is claimed, as the page claims it, only for REST routes.
- **The early layout shifts on /work/nova-prism (up to 0.0306) and /work/norav (up to 0.0136) aren't from this change.** `motion:check` measures the same values on production version 37. So does Proof's 0.0048 at 320 px.

## The copy for review (G3)

The steps and the outcomes of Before, After, Register routes, Add a route outside the contract and Run the test are the published case studies' own words, in both languages. The rest is new.

**Approved as written by the owner on 2026-12-08**, every item as recommended: the Proof caption that doesn't repeat decision 01, Before and After, the second step named Phone, Drop Realtime and its outcome, the Nova Prism caption, and its buttons.

### Proof App, `judging-queue`

| | EN | RU |
| --- | --- | --- |
| Caption | How the phone gets its verdict, before and after the queue | Как телефон получает вердикт: до очереди и после |
| Systems | Before · After | До · После |
| Buttons | Before · After · Drop Realtime | До · После · Отключить Realtime |
| Steps, before | Phone → Request → Gemini | Телефон → Запрос → Gemini |
| Steps, after | Phone → Pending row → Trigger → pgmq job → Worker → Gemini → Verdict → Realtime → Phone, and a dashed poll from Phone to Verdict | Телефон → Строка ожидания → Триггер → Задача pgmq → Воркер → Gemini → Вердикт → Realtime → Телефон |
| Before shows | The request waited for Gemini, up to 90 seconds, and Supabase cut it off with HTTP 546. | Запрос ждал Gemini до 90 секунд, и Supabase обрывал его с HTTP 546. |
| After shows | The phone inserts a pending row. A trigger puts a job on a pgmq queue, a worker calls Gemini, and the verdict comes back over Realtime. | Телефон вставляет строку в статусе ожидания. Триггер ставит задачу в очередь pgmq, воркер вызывает Gemini, а вердикт возвращается через Realtime. |
| Drop Realtime shows | Realtime drops, and polling brings the verdict back instead. | Realtime обрывается, и вердикт возвращает опрос. |

### Nova Prism, `api-contract`

| | EN | RU |
| --- | --- | --- |
| Caption | The contract the API registers its routes from | Контракт, по которому API регистрирует маршруты |
| Systems | Contract · API | Контракт · API |
| Steps | Test → 70 operations → Routes; 25 events → Socket.IO | Тест → 70 операций → Маршруты; 25 событий → Socket.IO |
| Buttons | Register routes · Add a route outside the contract · Run the test | Зарегистрировать маршруты · Добавить маршрут вне контракта · Запустить тест |
| Register routes shows | The API registers its routes from the contract. | API регистрирует маршруты по контракту. |
| Outside shows | The API refuses a route that isn't in the contract. | API отказывается регистрировать маршрут, которого нет в контракте. |
| Run the test shows | A test fails unless every operation is registered and has been called successfully. | Тест падает, если хоть одна операция не зарегистрирована или ни разу не была успешно вызвана. |
