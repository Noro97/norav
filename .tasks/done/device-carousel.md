# Case studies: the screenshots on a laptop and a phone

**Status:** 2026-12-18. The owner's ask, and their yes to publish it with the two device photos they sent.

**Changed.**
- `DeviceCarousel` shows a study's captures on a laptop and a phone side by side. The arrows, the arrow keys and a swipe move both screens at once; a click still opens the capture large.
- `deviceSlides` splits the figures: a wide still goes on the laptop, the upright still right after it on the phone. Clips stay in the grid under them. Yerevan Hood has no phone captures, so it has the laptop alone.
- The device photos are cut out in `public/assets/devices/`, and each screen's transform is measured from its photo.
- Closing a picture gives focus back to what opened it. It was lost on the live site too: the browser refuses focus outside a modal that is still open.

**Checked.**
- All four studies in English and Russian at 1440 and 375 px: every picture loads, nothing scrolls sideways, and the height holds from slide to slide. `motion:check` on the build passes.
- The React review's findings fixed: pinch zoom blocked over the devices, a drifting scroll that changed the slide, and Alt+Left taken from the browser.

**Left.**
- The stylesheet has 194 bytes of gzip left on the Mac, so the carousel styles inline what only it uses.
- The laptop photo is about 1000 px wide and a little soft on a large screen. A larger original would need its transform measured again.
