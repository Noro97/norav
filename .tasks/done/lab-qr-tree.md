# QR Tree is four trees

**Status:** 2026-12-26. The fifth exhibit improved in place. The owner approved the brief, with four trees by season and decorations at their own request, then the finished page with its words, and asked to publish. Released as version 86.

**Changed.**
- In creative-lab (#54): the exhibit is written anew under its old name and id, `qr-tree`. Each dark square of the code is a column of leaves along one line to the visitor's eye, so the tree turns into the code by itself when they climb above it; the first version flattened the crown onto the ground. A cherry, a willow, a maple or a pine, bare or with lanterns, ribbons or lights. The page reads every tree before it shows it, and its own picture again at the top. The ground and the rocks come from a Blender script.
- Here: migration 0101 gives the card its line in both languages and its new poster, and the page's search listing the same line. The home page's tall card shows the middle of the poster, where the tree stands before its moon, so its own crop is gone.

**Checked.** The schema tests with a new block for 0101, the site's tests, type check, lint and build. The migration and the release were rehearsed on a copy of production, and the production dry run matched it to the checksum. The exhibit was played through on the live page at 1440 and 375 px with an empty console, and Apple's two code readers read the tree off its screenshots.
The exhibit itself: 16 pairs of tree and decoration at five sizes from 320 px, all read by the page and by both of Apple's readers. Keyboard, reduced motion, no WebGL, lost files, Safari on the iPhone simulator. 60 frames a second at 375 px with the processor six times slower.

**Left.** A real phone's camera, Android, a printed picture and people other than the owner have not tried it. One goal of the brief is missed: the first load is 591 KB against 450 (it was 645 before).
