# Slow Query and Lost Edits join the Lab

**Status:** 2026-12-20. The owner chose both, approved their briefs and their copy, and asked to publish. Released as version 73.

**Changed.**
- In creative-lab: Lost Edits (#39) and Slow Query (#40). 19 exhibits are public, which is the Lab's new limit.
- Here: migration 0085 gives each a row at the start of the Projects and a page `lab/<id>`. The names and lines are the Lab catalog's, word for word, in English only.
- Two posters in `public/assets/lab`. No code: neither needs the microphone or the camera.

**Checked.** The schema tests with a new block for 0085, the site's tests, type check, lint and build. The migration and the release were rehearsed on a copy of production, and the site was built from that copy: `/lab` and the two pages at 1440 and 375 px, with Postgres running inside the page's frame.

**Left.** Not tried: a real phone's memory with Slow Query (Safari in the simulator ran it), Firefox, a screen reader. On a phone, Slow Query is only worth timing over https: Safari in iOS 27 runs plain http pages without its JIT, about 25 times slower.
