# The scenes move where the browser allows 30 frames a second, 2026-12-19

The owner said yes to the fix. On a low battery Chrome gave 30 frames a second, and the hero stood still in eight loads of eight: the meter wanted 50.

- `src/gl/frames.ts`: steady frames up to 40 ms apart are no longer dropped at once. The meter asks for 20 frames with nothing drawn and compares. The same pace means the browser's own limit, so the drawing holds. A faster one means the drawing is too heavy, so it drops, as before.
- Nothing changes at 50 frames and up, or where the frames are uneven.
- The hero, `/work`'s radar and the Lab's specimen skip their drawing while the meter rests.
- Not seen on a real phone in its low power mode.
