# Adaptive AI Legal OS is Sign Here

**Status:** 2026-12-26. The third exhibit improved in place. The owner chose it, approved the brief, a playable draft, then the version with graphics and its words, and asked to publish. Released as version 84.

**Changed.**
- In creative-lab (#50): the exhibit is written anew under its old id, `legal`. A visitor signs a lease with five stamps while a robot prints notes on it: first on a page that grows with the notes, then on one where each note prints inside a strip of three lines and nothing below it moves. The two sheets end up side by side, with the ink where it fell. The desk, the robot and the stamp are drawn by one Blender script. No WebGL.
- Here: migration 0099 gives the card its new name, its line in both languages and its new poster, and the page's search listing the same name and line. The home page's tall card shows the left edge of the poster, where the robot prints.

**Checked.** The schema tests with a new block for 0099, the site's tests, type check, lint and build. The migration and the release were rehearsed on a copy of production, and the production dry run matched it to the checksum. The exhibit was played through on the live page at 1440 and 375 px with an empty console: 3 and 2 of 5 on the usual page, 5 of 5 on the steady one. The card was read on the home page and in the Lab's index at both widths, in English and Russian.
The exhibit itself: 1920 to 320 px, mouse, touch, keyboard, reduced motion, the accessibility tree. A simulated hand made 72 runs: 5 of 5 on the steady page every time with 0 px moved, 3.2 to 4.3 of 5 on the usual one. Mobile Lighthouse 0.99, LCP 2.1 to 2.2 s, CLS 0.0007.

**Left.** A real phone, a screen reader user and people other than the owner have not tried it. In Safari (the iPhone simulator) only the first page was checked with the graphics. First load on a desktop is 472 KB, 44 over the brief's goal; a phone gets 353.
