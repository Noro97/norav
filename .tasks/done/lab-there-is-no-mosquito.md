# There Is No Mosquito joins the Lab

**Status:** 2026-12-28. The owner approved the brief, then the finished exhibit with its words, and asked to publish. Released as version 93. It is the thirteenth exhibit, and its id and address are `aether`.

**Changed.**
- In creative-lab (#68): a hidden page that sold an invented see-through synthesizer became a radio play. Four machines made in Blender each make one sound, and one knob changes one number: a wing's rate, a cup's ring, a wall's cutoff, a rain's density. The page answers with what a listener would hear. At the end the night plays by itself, and a visitor can spoil it. The sixteen-step sequencer, its keyboard and presets are gone; they are in that repo's history.
- Here: migration 0109 adds the row between Right Twice a Day and Voice Booth, with its line in English and Russian, and the page.

**Checked.** The schema tests with a new block for 0109, the site's tests, type check, lint, build, sizes and chunks. The migration and the release were rehearsed on a copy of production, and the production dry run matched it but for the new ids.

The exhibit itself: the whole story by mouse and touch, the keyboard, axe, reduced motion, pictures that never arrive, a hidden tab, window sizes from 320x568 to 1920x1080, 60 frames a second at 375 px with the processor six times slower.

**Found late.** On a phone the slider never turned the sound on: a finger counts as a press only once it is lifted, and the sound was asked for while it moved. A machine whose pictures were still on their way left the one before it on the screen.

**Left.** A real phone, Safari and the sounds by ear have not been tried by a session. Lighthouse puts the exhibit's mobile LCP at 2.7 s, against a goal of 2.5 s; measured with a slowed processor and network it is 1.5 s.
