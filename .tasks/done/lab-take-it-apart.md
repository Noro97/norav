# Vehicle Showroom is Take It Apart

**Status:** 2026-12-26. The sixth exhibit improved in place. The owner approved the brief, asked for several machines with a role and figures of their own, then approved the finished page with its words and asked to publish. Released as version 88.

**Changed.**
- In creative-lab (#56): the exhibit is written anew under its old id, `showroom`. Lantern, Stove, Postman and Gardener stand where they broke down, and someone waits for each. A visitor pulls a part: it comes off, or the part that holds it flashes and is named. What holds what is worked out from the shapes of the Blender models, and the tests work it out again from the files the page loads. A garage to pick from, the shortest way played by itself, and a sheet of the steps to save.
- Here: migration 0104 gives the card its name, its line in both languages and its new poster, and the page's search listing the same. The home page's tall card shows the truck with its lighthouse.

**Checked.** The schema tests with a new block for 0104, the site's tests, type check, lint and build. The migration and the release were rehearsed on a copy of production, and the production dry run matched it to the checksum. The exhibit was played through on norav.dev at 1440 and 375 px.
The exhibit itself: all four stories by touch, Lantern by mouse, keyboard, reduced motion, no WebGL, lost files, a lost graphics context, 320 to 1440 px. 60 frames a second at 375 px with the processor six times slower, 595 KB at first load.

**Found late, in Safari on the iPhone simulator.** A free part pulled across its way out stood still and said nothing: the test scripts had only ever pulled along it. Now it comes off whichever way it is pulled. The simulator's graphics can't compare depths, so three.js's soft shadows covered the ground; the exhibit tries that first and falls back to hard-edged ones.

**Left.** A real phone and people other than the owner have not tried it. At text twice the usual size on 320 to 375 px a long heading can run under the page's buttons.
