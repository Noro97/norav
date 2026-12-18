# About's portrait is React Bits' Lanyard, 2026-12-19

The owner sent the Lanyard and asked for it in place of the photo on `/about`. The first try was my own badge in CSS with my own physics, to keep three.js out. The owner found it ugly and buggy and asked for the same component, so this is it.

- **`src/lib/lanyard/`** is the component's physics, meshes, light and finish, with types added and the options we don't use left out. Its licence (MIT + Commons Clause) is beside it.
- **Ours:** the canvas covers the section, so the badge can be dragged over the page; the card's picture (photo, logo, `norav.dev`); the second photo and the rain on the back; a button for the keyboard; a still card where there is no WebGL.
- **One fix to the original:** it stepped its physics by the screen's uneven frames, which kept the badge trembling with no breeze. The step is constant now, and it comes to rest.
- **three.js** is a dependency again, 148 KB gzip in a chunk only `/about` fetches, after the page has drawn. The plan says so now.
- Nothing to publish: the content is the same.
