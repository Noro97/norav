-- =============================================================================
-- norav CMS · 0069 · The Lab has no WebGL group
--
-- Nothing here is live until a release publishes it (version 55).
--
-- The owner narrowed the Lab on 2026-12-15 (creative-lab#23): it takes only work
-- whose goal can be justified and that can grow into solving a real problem.
-- Tactile Type and Shader Carousel don't enter it, tactile-glitch and the hidden
-- web3 leave its public list, and the WebGL group no longer exists: /lab lists
-- Projects and Games (docs/plan/lab.md).
--
--   1. The page lab/tactile-glitch goes to the Trash, with its section, as the
--      CMS moves a page there. vercel.json sends its address to /lab/.
--   2. The `lab` rows for tactile-glitch and web3 go to the Trash. Their copy
--      and posters stay with them. Each row's version goes up by one, so an
--      editor holding it from before gets a conflict rather than saving it back.
--   3. The Lab index loses its WebGL heading.
--   4. A row someone has filed under WebGL since is filed under Projects, the
--      group a row without one reads as.
--
-- Each step finds only what it changes, so a second run changes nothing, and a
-- database without these rows or pages is left as it was.
-- =============================================================================

-- 1. ---------------------------------------------------------------------------
update pages
   set deleted_at = now()
 where slug = 'lab/tactile-glitch'
   and deleted_at is null;

-- 2. ---------------------------------------------------------------------------
update entries
   set deleted_at = now(),
       version = version + 1
 where collection = 'lab'
   and slug in ('tactile-glitch', 'web3')
   and deleted_at is null;

-- 3. ---------------------------------------------------------------------------
update block_translations t
   set content = t.content #- '{groups,webgl}'
  from blocks b
 where b.id = t.block_id
   and b.type = 'lab_index'
   and t.content -> 'groups' ? 'webgl';

-- 4. ---------------------------------------------------------------------------
update entries
   set data = data || '{"group": "projects"}'::jsonb,
       version = version + 1
 where collection = 'lab'
   and deleted_at is null
   and data ->> 'group' = 'webgl';
