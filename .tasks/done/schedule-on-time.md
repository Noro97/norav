# Scheduled publishes go out on time

**Status:** 2026-12-23, code only: no migration, nothing to publish.

**Why.** Only GitHub Actions called `/api/cron/publish`, and GitHub drops most runs of a schedule this frequent. From 15 to 23 December it made 34 of about 770: usually 5 hours apart, once 19. The CMS promised 15 minutes and showed nothing when a publish was late.

**Changed.**
- Vercel calls the route every 15 minutes (`schedules` in `cms/vercel.json`, by the same `CRON_SECRET`). Vercel Schedules is in beta and allows this on Hobby; the older Vercel Cron is still once a day there.
- The GitHub workflow stays behind it. Repeated and overlapping calls are safe: a schedule is claimed once, and a publish of what is live cuts no version.
- A publish still waiting 30 minutes past its time says so, with what to do. An open tab asks again each minute while one is due, so it never calls a finished one late.

**Checked.** CMS tests, typecheck and build; the site's checks; `vercel build` on a scratch copy registers the schedule. The late line at 1440 and 375 px in a local CMS.

**Good to know.**
- On Hobby a run starts up to 15 minutes after its slot, and a team has 5,000 runs a month. This one uses about 2,900, so a second one this frequent would not fit.
- Vercel doesn't retry a failed call. The next one finds everything still due.
- A claude/ branch isn't deployed, so a change to `vercel.json` is first tried on `main`. `npx vercel build` on a copy with a made-up `.vercel/project.json` checks it before that, with no account.
