# A robot in the hero, 2026-12-19

The owner didn't want their face in the banner: it is on `/about` already. They asked for research and the best thing to put there.

- **Why a robot of our own.** Its face is a screen and its neck shows the joints, which is the H1: interfaces, and the systems under them. The popular ready-made one (a Spline scene) is 1.8 MB gzip and on many sites. This one is a shader of 4 KB or so in the canvas the hero already had, with no dependency.
- **What it does:** looks at the mouse, blinks and glances about by itself, smiles over the hero's links. Under reduced motion it stands still, and without a graphics card its still picture stays.
- **Files:** `src/gl/hero/`, `src/content/hero.ts` (`heroFigure`), `scripts/robot-still.mjs` for the still pictures. The cut-out portrait's files are gone.
- **Nothing to publish.** The hero's `photo` is the default path in both languages, and that now means the robot. Another photo set in the CMS is drawn as before.
- **Checked** at 1440, 1024, 820, 640 and 375 px in English and Russian, with and without reduced motion: the words keep 5.2:1 at their worst pixel with the mouse on them, the still picture and the drawing line up to the pixel, and it holds 60 frames a second on the Mac.
- **Found on the way:** the motion check caught a WebGL error under reduced motion, where the first frame came before the box's size.
- The owner said yes to the look the same day. Not seen on a real phone.
