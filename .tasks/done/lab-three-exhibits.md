# Vehicle Showroom, CELLFORGE and Voice Booth join the Lab

**Status:** 2026-12-20. The owner chose all three, approved their briefs and their copy, and asked to publish.

**Changed.**
- In creative-lab: Vehicle Showroom (#35), Voice Booth (#36) and CELLFORGE (#37). 17 exhibits are public, which is the Lab's new limit.
- Here: migration 0082 gives each a row under Projects, after Hands-free, and a page `lab/<id>`. The names and lines are the Lab catalog's, word for word, in English only.
- Voice Booth's frame may use the microphone, as avatar's does (`LISTENS` in `LabExhibit.tsx`). Every other frame still refuses it.
- Three posters in `public/assets/lab`.

**Checked.** The schema tests with a new block for 0082, the site's tests, type check, lint and build. The migration and the release were rehearsed on a copy of production, and the site was built from that copy: `/lab` and the three pages at 1440 and 375 px with an empty console.

**Left.** Not tried: a real phone, Safari, Firefox, and Voice Booth with a real microphone. CELLFORGE needs WebGPU; a browser without it gets the Lab's explanation and poster.
