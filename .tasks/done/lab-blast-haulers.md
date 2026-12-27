# Blast Haulers is played with as few charges as you can

**Status:** 2026-12-27. The last of Arcade's three stages. The owner approved the brief, then the finished game with its words, and asked to publish. Released as version 91.

**Changed.**
- In creative-lab (#63): Blast Haulers is a new game. The date builds a yard of 6×8 tiles with eight things, four fuel drums, four columns and trucks around it. A blast breaks nothing: it shoves whatever stands beside it until something stops it. The score is the number of charges. A program that always loads the most it can right now sets the number to beat, and it can be beaten on every day of 2027. The fewest charges is exact, because every way is tried. Three finishes from Blender, four small yards to learn in, and 48 flat buttons where there is no WebGL. The board under it is now shared with CryoGrid.
- Here: migration 0107 gives Arcade's card a picture with the new game on its machine. Its name, line and listing still hold.

**Checked.** The schema tests with a new block for 0107, the site's tests, type check, lint, build, sizes and chunks. The migration and the release were rehearsed on a copy of production, and the production dry run matched it to the checksum. The game was played to a win on norav.dev at 1440 and 375 px, by a link with a number to beat, and so was CryoGrid.

The game itself: mouse, touch, keyboard, undo, links, past days, reduced motion, no WebGL, a slow and a lost network, 320 to 1440 px, 60 frames a second with the processor six times slower.

**Found late.** Two reviews found what the scripted games had not. A yard with a drum left in it still took charges after the win, so one more click spoiled the result. A lesson in a finish that had not arrived yet drew the old yard with the new one's rules and threw in every frame. Scripts that only play well miss both: try the click after the win, and the choice on a slow network.

**Left.** The room weighs 24 to 60 KB more, by the day's finish, because its table shows the game's own models. A finish can be chosen in Practice only. A real phone, Safari and the sound by ear have not been tried.
