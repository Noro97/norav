# Arcade opens on a room, and Echo is played by sound

**Status:** 2026-12-27. The seventh exhibit improved in place, the first of three stages. The owner approved the brief, then the finished page with its words, and asked to publish. Released as version 89.

**Changed.**
- In creative-lab (#59): Arcade opens on a room of three machines from Blender. Each table holds the level the game would open, built by the game's own code, and turning the date on the flip board rebuilds all three. Echo is new: a brass bell in a dark maze, whose sound goes down the corridors and round corners. A program that knows only what it has heard sets the number to beat, and a link opens the same day for a friend. In Blast Haulers and CryoGrid only what the room needs changed: Play opens the day's level at once, and Blast Haulers' stick, panel and cards work on a phone.
- Here: migration 0105 gives the card its new poster. Its name, line and listing still hold. The home page's tall card shows Echo's machine.

**Checked.** The schema tests with a new block for 0105, the site's tests, type check, lint, build, sizes and chunks. The migration and the release were rehearsed on a copy of production, and the production dry run matched it to the checksum. The page was opened on norav.dev at 1440 and 375 px by a friend's link.
The exhibit itself: 12 sizes from 320 to 2560 px, mouse, touch, keyboard, reduced motion, no WebGL, a lost graphics context, Safari on the iPhone simulator. 605 KB at first load on a phone.

**Found late.** One practice maze could be solved by the program, which counts cells, and not by a visitor: the bell is wider than some cells. The maze is redrawn, and a test now rolls the whole bell through every practice maze and every day of 2027.

**Left.** CryoGrid and Blast Haulers look as they did, and each gets its own pass. A real phone, the sound by ear and a person playing Echo to its end have not been tried.
