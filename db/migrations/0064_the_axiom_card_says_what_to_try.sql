-- =============================================================================
-- norav CMS · 0064 · The axiom card says what to try
--
-- Nothing here is live until a release publishes it (version 49).
--
-- The Lab's AXIOM//GRID exhibit was rebuilt around one test (creative-lab #13):
-- the same dashboard drawn as DOM for five seconds, against the GPU. The owner
-- approved its card line on 2026-12-15, in English. The `lab` collection holds
-- the lines the site's Lab teaser shows.
--
-- Russian is the owner's to write. Its row keeps its words and is marked behind
-- English, as saving the English row in the CMS marks it, so the Translations
-- screen (A5) lists it. The row's version goes up by one, so an editor holding
-- it from before gets a conflict rather than writing the old line back.
--
-- The line changes only where it is still the one 0036 wrote, so a second run
-- changes nothing and a line someone has edited since is kept.
-- =============================================================================

with changed as (
  update entry_translations t
     set data = jsonb_set(
           t.data,
           '{line}',
           to_jsonb($line$A dashboard of 3,000 nodes fed about 250 changes every 16 ms, drawn on the GPU. Render them as DOM for five seconds and compare the frame time your browser measures.$line$::text)
         )
    from entries e
   where t.entry_id = e.id
     and e.collection = 'lab'
     and e.slug = 'axiom'
     and e.deleted_at is null
     and t.locale = 'en'
     and t.data ->> 'line' = $line$An infrastructure dashboard: a 3D network of nodes, a plan view, and synthetic telemetry with alarms.$line$
  returning t.entry_id
),
behind as (
  update entry_translations t
     set status = 'stale'
    from changed c
   where t.entry_id = c.entry_id
     and t.locale <> 'en'
     and t.status = 'ready'
  returning t.entry_id
)
update entries set version = version + 1 where id in (select entry_id from changed);
