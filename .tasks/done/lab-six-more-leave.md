# Six more exhibits leave the Lab for good

**Status:** 2026-12-26. The owner pointed at six cards and asked for them to be deleted with their code. Released as version 87.

**Changed.**
- Slow Query (`slow-query`), Lost Edits (`lost-edits`), Hands-free (`hands-free`), CELLFORGE (`cellforge`), Neon Masks (`neon-masks`) and Voice to Text (`voice-to-text`). 11 exhibits stay.
- Migration 0102 moves their rows and pages to the CMS Trash, and 0103 deletes those twelve from it, which the owner confirmed the same day (#364). What else was in the Trash stays there.
- Here: the six addresses lead to `/lab/`, their posters are gone, no exhibit's frame may use the camera, and only Voice Booth's may use the microphone.
- In creative-lab (Noro97/creative-lab#57): the six packages, briefs, posters, catalog entries and stories, the dependencies only they used (PGlite, Transformers.js, MediaPipe), and the shared code left without a user: the WebGPU gate, the crash flag, the network guard, and the download progress.

**Checked.** The site's, the CMS's and the schema's tests, type checks, lint, build, and the size, chunk and prerender checks. The migrations and the release were rehearsed on a copy of production, and production's dry run matched it, checksum and all. The built pages at 1440 and 375 px. In creative-lab, every check and the public build.

**Left.** creative-lab#57 merges after this deploys. Git history still has the code, and the published versions before 87 still have the copy: restoring one would show the six with no picture and no exhibit.
