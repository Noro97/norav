# CryoGrid is cooled with as few fans as you can

**Status:** 2026-12-27. The second of Arcade's three stages. The owner approved the brief, then the finished game with its words, and asked to publish. Released as version 90.

**Changed.**
- In creative-lab (#61): CryoGrid is a new game. The date builds a table of hot server racks, the visitor sets fans and nothing else, and the heat answers at once. The score is the number of fans. A program that cools the hottest rack first sets the number to beat, and it can be beaten on every day of 2027. Three finishes from Blender, four small rooms to learn in, an upright phone, and 63 flat buttons where there is no WebGL. The room shows the same table, with the fans that cooled it.
- Here: migration 0106 gives Arcade's card a picture with the new game on its machine. Its name, line and listing still hold.

**Checked.** The schema tests with a new block for 0106, the site's tests, type check, lint, build, sizes and chunks. The migration and the release were rehearsed on a copy of production, and the production dry run matched it to the checksum. The game was played to a win on norav.dev at 1440 and 375 px, by a link with a number to beat.

The game itself: mouse, touch, keyboard, links, past days, reduced motion, no WebGL, a graphics context lost in play, 320 to 1440 px, 60 frames a second with the processor six times slower.

**Found late.** Winning a past day wiped the fans kept for today, so the room's table was hot again. The last seven rooms are kept now. The first fix looked right in its test and kept only one room in the browser: the save spreads what it reads into an object, so a list has to sit under a name.

**Left.** Arcade's first load grew from 603 to 643 KB, because its room shows the game's own models. Blast Haulers looks as it did and gets its own pass. A real phone, Safari and the sound by ear have not been tried.
