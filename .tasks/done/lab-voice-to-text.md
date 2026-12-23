# Voice to Text joins the Lab

**Status:** 2026-12-23. The owner chose it, approved its brief, its words and its sample, and asked to publish. Released as version 78.

**Changed.**
- In creative-lab (#43, #44): Voice to Text turns a voice note into text on the visitor's device, and pressing a line plays the recording from there. 14 exhibits are public.
- Here: migration 0093 gives it a row after Voice Booth, with the card's line in both languages, and the page `lab/voice-to-text`. Its frame may ask for the microphone. A poster in `public/assets/lab`.

**Checked.** The schema tests with a new block for 0093, the site's and the CMS's tests, type check, lint and build. The migration and the release were rehearsed on a copy of production, and the site was built from that copy and read at 1440 and 375 px in both languages with the live Lab in its frame.

On norav.dev all four of the model's files come through the Lab's rewrite and are kept in the site's cache after the first request, the 35 MB one included.

**Worth knowing.**
- The model is about 54 MB, on a press. Vercel's Hobby plan has 100 GB of traffic a month, so the account's usage is worth a look in the first month.
- `size:check` fails on a build made without `VITE_CMS_URL=https://cms.norav.dev`. It says so in its log.

**Left.** A real iPhone: Safari in the simulator ran the model with a peak of 764 MB. Firefox and a screen reader weren't tried.
