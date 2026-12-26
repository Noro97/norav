# Lift & Drag Tunnel is Stall

**Status:** 2026-12-26. The fourth exhibit improved in place. The owner approved the brief, then the finished page with its words, and asked to publish. Released as version 85.

**Changed.**
- In creative-lab (#52): the exhibit is written anew under its old id, `aero`. A visitor pulls a plane's nose up until the wing lets go of the air, finds that pulling harder doesn't help, and saves the plane by pushing the nose under the horizon. Lift and drag come from a 1955 wind tunnel report (NACA TN 3361); the smoke and the flight are a teaching model, and the page says so. The plane and the clouds come from two Blender scripts. The first version answered the other way round: the steeper the wing, the more lift.
- Here: migration 0100 gives the card its new name, its line in both languages and its new poster, and the page's search listing the same name and line. The home page's tall card shows the left edge of the poster, where the nose points up.

**Checked.** The schema tests with a new block for 0100, the site's and the CMS's tests, type check, lint and build. The migration and the release were rehearsed on a copy of production, and the production dry run matched it to the checksum. The exhibit was played through on the live page at 1440 and 375 px with an empty console. The card was read on the home page and in the Lab's index at both widths, in English and Russian.
The exhibit itself: eleven sizes from 320 px, mouse, touch, keyboard, reduced motion, no WebGL2, lost files, Safari on the iPhone simulator. 60 frames a second at 375 px with the processor six times slower. Mobile Lighthouse: performance 90, accessibility 100, CLS 0.001.

**Left.** A real phone and people other than the owner have not tried it. Two goals of the brief are missed: a phone's first load is 417 KB against 350 (the exhibit's own share is 178), and LCP is 2.7 s on a slowed line against 2.5.
