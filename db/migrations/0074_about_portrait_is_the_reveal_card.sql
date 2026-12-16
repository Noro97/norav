-- =============================================================================
-- norav CMS · 0074 · About's portrait is the card with two photos
--
-- Nothing here is live until a release publishes it (version 60). The owner
-- asked on 2026-12-16 for an interactive portrait card on About: the clean
-- photo at rest, a second one under the pointer. The site draws the card when
-- About's photo is public/assets/img/portrait-normal-v1.webp, and finds the
-- second photo beside it (src/content/portrait.ts).
--
-- Only an About block still showing the photo it had before changes, so a
-- photo the owner chose in the CMS is kept, and a second run changes nothing.
-- =============================================================================

update blocks
   set settings = settings || '{"photo": "/assets/img/portrait-normal-v1.webp"}'::jsonb,
       version = version + 1
 where type = 'about'
   and deleted_at is null
   and settings ->> 'photo' = '/assets/img/norayr-avetisyan.webp';
