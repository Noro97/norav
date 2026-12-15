-- =============================================================================
-- norav CMS · 0065 · The Lab cards match the Lab's catalog
--
-- Nothing here is live until a release publishes it (version 50).
--
-- Creative-Lab's catalog (packages/catalog/src/catalog.ts on its main, e9c64bc)
-- holds each public exhibit's name and card line, and says the lines are the
-- ones this collection publishes. The exhibits were rebuilt on 2026-12-15, and
-- the owner approved copying their names and lines here the same day.
--
-- 1. Five rows take the catalog's English. thermal, globe and avatar have new
--    names and lines; camera and legal keep their names and get new lines. A row
--    changes only where its English is still what 0036 wrote, so a second run
--    changes nothing and copy someone has edited since is kept. Russian is the
--    owner's to write: each Russian row keeps its words and is marked behind
--    English, as saving the English row in the CMS marks it, so the Translations
--    screen (A5) lists it. The row's version goes up by one, so an editor holding
--    it from before gets a conflict rather than writing the old copy back.
-- 2. qr-tree and web3 join the collection, built as 0036 built the others: a
--    link into the Lab and a poster captured from the Lab's public build, in
--    English only. The Translations screen lists their Russian as missing. They
--    are added only where the collection already has rows, so a database with no
--    site yet, like the one the schema tests build first, is left as it was.
--
-- axiom already matches (0064), and so do 2048 and bomber. The catalog's line
-- for tactile-glitch is shorter than this row's, and wasn't in what the owner
-- approved, so the row stays as it is.
-- =============================================================================

-- 1. New names and lines ---------------------------------------------------------
with card(slug, was_title, was_line, title, line) as (
  values
    ('thermal',
     $was$Aeris Thermal Zero$was$,
     $was$A city's heat and airflow, simulated in the browser, with the city generated in a Web Worker.$was$,
     $title$Heat Island Sandbox$title$,
     $line$Light roofs, trees or a wind corridor: which cools which street? Paint them on a generated district and watch the model's surface temperature answer in seconds.$line$),
    ('globe',
     $was$Logistics 3D Globe$was$,
     $was$A globe drawn from coastline data, with flight arcs between hubs and labels laid over it.$was$,
     $title$Bottleneck Globe$title$,
     $line$Which lane limits the whole network? Pick two hubs, close one on the way, and watch the bottleneck move. The maximum flow is computed in your browser.$line$),
    ('camera',
     $was$Optic Lab$was$,
     $was$A camera on a workbench: focal length, aperture and focus drive a thin-lens model and a live depth of field.$was$,
     $title$Optic Lab$title$,
     $line$How much of the picture will be sharp? Change the aperture, focal length or focus, and a thin-lens model shows the depth of field as numbers and in the viewfinder.$line$),
    ('avatar',
     $was$Holographic Avatar$was$,
     $was$A cloud of GPU particles that changes shape with sound, analysed live with Web Audio.$was$,
     $title$Voice State Cloud$title$,
     $line$Is the assistant hearing you, thinking or talking? A particle cloud shows which by its shape, driven by your microphone. Your voice never leaves the browser.$line$),
    ('legal',
     $was$Adaptive AI Legal OS$was$,
     $was$An interface study for a contract-review workspace, with a live hex data stream and a layout that packs itself.$was$,
     $title$Adaptive AI Legal OS$title$,
     $line$Streamed AI answers that don't move the page: each cell reserves its declared shape before the first word, and the browser measures the layout shift live.$line$)
),
changed as (
  update entry_translations t
     set data = t.data || jsonb_build_object('title', c.title, 'line', c.line)
    from entries e, card c
   where t.entry_id = e.id
     and e.collection = 'lab'
     and e.slug = c.slug
     and e.deleted_at is null
     and t.locale = 'en'
     and t.data ->> 'title' = c.was_title
     and t.data ->> 'line' = c.was_line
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

-- 2. Two more exhibits ------------------------------------------------------------
insert into entries (collection, slug, position, is_visible, data)
select 'lab', n.slug, n.position, true, n.data::jsonb
  from (values
    ('web3',    5500, '{"href":"/lab/#web3","poster":"/assets/lab/web3-v1.webp","clip":""}'),
    ('qr-tree', 7500, '{"href":"/lab/#qr-tree","poster":"/assets/lab/qr-tree-v1.webp","clip":""}')
  ) as n(slug, position, data)
 where exists (select 1 from entries where collection = 'lab' and deleted_at is null)
-- The unique index is partial, so the conflict target carries the same predicate.
on conflict (collection, slug) where deleted_at is null do nothing;

insert into entry_translations (entry_id, locale, data, status)
select e.id, 'en', jsonb_build_object('title', n.title, 'line', n.line), 'ready'
  from entries e
  join (values
    ('web3',
     $title$Tactile Inflatable Web3$title$,
     $line$An endless canvas you drag and fling, where inflatable letters wobble and glitch the faster you move.$line$),
    ('qr-tree',
     $title$QR Tree$title$,
     $line$A tree whose crown is a working QR code: type a link, look from above, and download it as SVG or PNG. A test decodes every render back to its link.$line$)
  ) as n(slug, title, line) on n.slug = e.slug
 where e.collection = 'lab' and e.deleted_at is null
on conflict (entry_id, locale) do nothing;
