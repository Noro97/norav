# Hyper Conduit joins the Lab

**Status:** 2026-12-24. The owner chose it from the paused games, asked for a stronger look with models built in Blender, approved the brief, got the finished game on a private page, approved its words and asked to publish. Released as version 80.

**Changed.**
- In creative-lab (#46): the owner's prototype is rebuilt as a flight through a giant synthesizer. One Blender script builds the models and the grids of distances the hits are read off, so the ship only hits what is drawn. 16 exhibits are public.
- Here: migration 0095 gives it a row after Arcade, with the card's line in both languages, and the page `lab/hyper-conduit`. A poster in `public/assets/lab`.

**Checked.** The schema tests with a new block for 0095, the site's tests, type check, lint and build. The migration and the release were rehearsed on a copy of production, and the site was built from that copy and read at 1440 and 375 px in both languages with the new Lab build in its frame.

**Worth knowing.** On the Lab's mobile Lighthouse the largest paint comes at 2.7 s, over the 2.5 s budget, the same as Voice to Text.

**Left.** A real phone, and Safari on a Mac and Firefox: Safari was tried in the iPhone simulator only. If a phone shows under 60 frames a second, the models and the glow get simpler first.
