# Heat Island Sandbox is a city

**Status:** 2026-12-25. The owner asked to improve the exhibits the Lab already has, this one first: better design and logic, models that look like a city. They approved the brief, tried the new version locally, approved its words and asked to publish. Released as version 82.

**Changed.**
- In creative-lab (#48): the exhibit is written anew. A city from one Blender script, whose houses cast shade in the model and on screen; one task, ten trees on one street; a day from 6:00 to 24:00 to drag; a divider between the city and its heat. The heat model is plain TypeScript in a Web Worker. The wind corridor, the trials table, export and sound are gone.
- Here: migration 0097 gives the card its new line in both languages and its new poster, and the page's search listing the same line. The home page's tall card shows the middle of the poster, where the divider stands.

**Checked.** The schema tests with a new block for 0097, the site's tests, type check, lint and build. The migration and the release were rehearsed on a copy of production. The live page was read at 1440 and 375 px. The exhibit itself: 1920 to 320 px, mouse, touch, keyboard, reduced motion, a lost model file. First load 554 KB with the models, 621 before.

**Left.** A real phone: speed there is not measured, only on a computer with its CPU slowed. A link to a layout, more streets with tasks and the wind's direction, in the brief, are not built.
