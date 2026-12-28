// =============================================================================
// norav CMS · schema test harness
//
// Applies every migration to an ephemeral PostgreSQL (PGlite — real Postgres
// compiled to WASM), then asserts the invariants the API relies on. No Docker,
// no local cluster, no cleanup.
//
//   cd db && npm install && npm test
// =============================================================================
import { PGlite } from '@electric-sql/pglite'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const db = new PGlite()

let pass = 0
let fail = 0
const results = []

function check(name, ok, detail = '') {
  if (ok) {
    pass++
    results.push(['PASS', name, ''])
  } else {
    fail++
    results.push(['FAIL', name, detail])
  }
}

async function expectError(name, fn, matcher) {
  try {
    await fn()
    check(name, false, 'expected an error, statement succeeded')
  } catch (e) {
    const message = e.message || String(e)
    check(name, matcher ? matcher.test(message) : true, matcher ? `message was: ${message}` : '')
  }
}

// ---------------------------------------------------------------------------
// 1. Migrations apply cleanly, in order
// ---------------------------------------------------------------------------
const files = readdirSync(join(root, 'migrations')).filter((f) => f.endsWith('.sql')).sort()
for (const file of files) {
  try {
    await db.exec(readFileSync(join(root, 'migrations', file), 'utf8'))
    check(`migration ${file}`, true)
  } catch (e) {
    check(`migration ${file}`, false, e.message)
    console.error(`\n  ${file} failed:\n  ${e.message}\n`)
    break
  }
}

// ---------------------------------------------------------------------------
// 2. Fixtures
// ---------------------------------------------------------------------------
const {
  rows: [owner],
} = await db.query(
  `insert into admin_users (email, password_hash, role) values ('Owner@Norav.dev', 'x', 'owner') returning id`,
)
const {
  rows: [page],
} = await db.query(`insert into pages (slug, status) values ('home', 'published') returning id`)
const {
  rows: [hero],
} = await db.query(
  `insert into blocks (page_id, type, position, anchor_id) values ($1, 'hero', 1000, 'hero') returning id, version, updated_at`,
  [page.id],
)
await db.query(
  `insert into block_translations (block_id, locale, content) values ($1, 'en', '{"subtitle":"Engineer"}'::jsonb)`,
  [hero.id],
)

// ---------------------------------------------------------------------------
// 3. Identity
// ---------------------------------------------------------------------------
await expectError(
  'admin_users.email is unique case-insensitively',
  () => db.query(`insert into admin_users (email, password_hash) values ('owner@norav.dev', 'y')`),
  /admin_users_email_key|duplicate key/i,
)

await expectError(
  'admin_users.role is constrained',
  () => db.query(`insert into admin_users (email, password_hash, role) values ('a@b.c', 'y', 'root')`),
  /check constraint/i,
)

{
  const { rows } = await db.query(
    `insert into sessions (user_id, token_hash, expires_at) values ($1, 'sha256:abc', now() + interval '30 days') returning id`,
    [owner.id],
  )
  check('sessions insert', rows.length === 1)
  await expectError(
    'sessions.token_hash is unique',
    () =>
      db.query(
        `insert into sessions (user_id, token_hash, expires_at) values ($1, 'sha256:abc', now())`,
        [owner.id],
      ),
    /duplicate key/i,
  )
}

// ---------------------------------------------------------------------------
// 4. Blocks: ordering, anchors, optimistic lock, cascade
// ---------------------------------------------------------------------------
await db.query(
  `insert into blocks (page_id, type, position, anchor_id) values ($1, 'about', 2000, 'about'), ($1, 'skills', 3000, 'skills')`,
  [page.id],
)

// A fractional index means "insert between" writes one row, not the whole page.
await db.query(
  `insert into blocks (page_id, type, position, anchor_id) values ($1, 'capabilities', 1500, 'capabilities')`,
  [page.id],
)
{
  const { rows } = await db.query(
    `select type from blocks where page_id = $1 and deleted_at is null order by position`,
    [page.id],
  )
  check(
    'fractional position keeps order without renumbering',
    rows.map((r) => r.type).join(',') === 'hero,capabilities,about,skills',
    rows.map((r) => r.type).join(','),
  )
}

await expectError(
  'anchor_id is unique per page',
  () => db.query(`insert into blocks (page_id, type, position, anchor_id) values ($1, 'hero', 9000, 'hero')`, [page.id]),
  /blocks_anchor_key|duplicate key/i,
)

{
  // Soft-deleting frees the anchor — the partial index only covers live rows.
  await db.query(`update blocks set deleted_at = now() where page_id = $1 and anchor_id = 'skills'`, [page.id])
  const { rows } = await db.query(
    `insert into blocks (page_id, type, position, anchor_id) values ($1, 'skills', 4000, 'skills') returning id`,
    [page.id],
  )
  check('soft delete releases the anchor', rows.length === 1)
}

{
  await db.query(`update blocks set settings = '{"showScrollHint":false}'::jsonb where id = $1`, [hero.id])
  const { rows } = await db.query(`select updated_at from blocks where id = $1`, [hero.id])
  check(
    'updated_at trigger fires on update',
    new Date(rows[0].updated_at).getTime() >= new Date(hero.updated_at).getTime(),
  )
}

await expectError(
  'block_translations rejects an unknown locale',
  () => db.query(`insert into block_translations (block_id, locale) values ($1, 'de')`, [hero.id]),
  /check constraint/i,
)

{
  const {
    rows: [temp],
  } = await db.query(
    `insert into blocks (page_id, type, position) values ($1, 'tech_marquee', 5000) returning id`,
    [page.id],
  )
  await db.query(`insert into block_translations (block_id, locale) values ($1, 'en')`, [temp.id])
  await db.query(`delete from blocks where id = $1`, [temp.id])
  const { rows } = await db.query(`select 1 from block_translations where block_id = $1`, [temp.id])
  check('deleting a block cascades to its translations', rows.length === 0)
}

// ---------------------------------------------------------------------------
// 5. Collections
// ---------------------------------------------------------------------------
await db.query(
  `insert into entries (collection, slug, position, data) values ('experience', 'proof-app', 1000, '{"period":"Feb 2026 — Present"}'::jsonb)`,
)
await expectError(
  'entries.slug is unique per collection',
  () => db.query(`insert into entries (collection, slug, position) values ('experience', 'proof-app', 2000)`),
  /entries_slug_key|duplicate key/i,
)
{
  const { rows } = await db.query(
    `insert into entries (collection, slug, position) values ('project', 'proof-app', 1000) returning id`,
  )
  check('the same slug is free in another collection', rows.length === 1)
}

// ---------------------------------------------------------------------------
// 5b. 0022 rewrites the hero and the bio — only the copy that shipped
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0022_the_site_speaks_in_the_readme_voice.sql'), 'utf8')
  const {
    rows: [about],
  } = await db.query(
    `insert into blocks (page_id, type, position, anchor_id) values ($1, 'about', 9500, 'about-copy') returning id`,
    [page.id],
  )
  const shipped = {
    bio: {
      lead: [{ text: 'I build interfaces that feel alive — and think.', accent: 'main' }],
      paragraphs: [{ text: 'With 7+ years of experience' }, { text: 'Currently seeking senior or staff-level roles' }],
    },
    role: 'Frontend-Focused Fullstack Engineer',
    facts: [{ label: 'Location', value: 'Yerevan, Armenia' }, { label: 'Status', value: 'Open to offers' }],
    socials: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/Noro97' }],
  }
  await db.query(
    `insert into block_translations (block_id, locale, content) values ($1, 'en', $2::jsonb)`,
    [about.id, JSON.stringify(shipped)],
  )
  await db.query(`update block_translations set content = '{"subtitle":"Fullstack Engineer","scrollHint":"Scroll"}'::jsonb where block_id = $1`, [hero.id])

  await db.exec(file)
  await db.exec(file)

  const contentOf = async (id) => {
    const { rows } = await db.query(`select content from block_translations where block_id = $1 and locale = 'en'`, [id])
    return rows[0].content
  }
  const heroCopy = await contentOf(hero.id)
  check('the hero subtitle is rewritten', heroCopy.subtitle === 'Fullstack Engineer, frontend-focused')
  check('with a number in the tagline', heroCopy.tagline?.some((run) => run.text.includes('50K')))
  check('and the scroll hint left alone', heroCopy.scrollHint === 'Scroll')

  const aboutCopy = await contentOf(about.id)
  check('the role line reads as the hero does', aboutCopy.role === 'Fullstack Engineer, frontend-focused')
  check('the bio lead is rewritten', aboutCopy.bio.lead[0].text.startsWith('I build interfaces that hold up'))
  check('the first paragraph is rewritten', aboutCopy.bio.paragraphs[0].text.includes('production incident'))
  check('the second paragraph is kept', aboutCopy.bio.paragraphs[1].text === 'Currently seeking senior or staff-level roles')
  check('the status fact is narrowed, found by value', aboutCopy.facts[1].value === 'Open to senior/staff roles')
  check('the other facts and the socials are untouched', aboutCopy.facts[0].value === 'Yerevan, Armenia' && aboutCopy.socials.length === 1)

  await db.query(`update block_translations set content = '{"subtitle":"Reworded by hand"}'::jsonb where block_id = $1`, [hero.id])
  await db.exec(file)
  check('copy reworded in the admin is left alone', (await contentOf(hero.id)).subtitle === 'Reworded by hand')
}

// ---------------------------------------------------------------------------
// 5c. 0024 repoints every product image at a drawn one — uploads only
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0024_illustrations_in_the_palette.sql'), 'utf8')
  await db.query(
    `update entries set data = data || '{"image":"https://blob.example/media/d1bf3316-x.png"}'::jsonb where collection = 'experience' and slug = 'proof-app'`,
  )
  const {
    rows: [bento],
  } = await db.query(
    `insert into blocks (page_id, type, position) values ($1, 'bento_grid', 9600) returning id`,
    [page.id],
  )
  const before = {
    sectionLabel: 'Deep Dive',
    projects: [
      { project: 'nexusroute', title: 'NexusRoute', image: 'https://blob.example/media/65b68898-x.png' },
      { project: 'proof', title: 'Proof', image: '' },
    ],
    tiles: [
      { title: 'Performance Audit', image: 'https://blob.example/media/26394992-x.png' },
      { title: 'Hand-placed', image: '/assets/mine.png' },
    ],
    illustrations: { omnigrid: 'https://blob.example/media/e145c603-x.png', gamification: '/assets/mine.svg' },
    badges: [{ rarity: 'rare', image: 'https://blob.example/media/badge.svg' }],
  }
  await db.query(
    `insert into block_translations (block_id, locale, content) values ($1, 'en', $2::jsonb)`,
    [bento.id, JSON.stringify(before)],
  )
  await db.exec(file)
  await db.exec(file)
  const { rows: entry } = await db.query(`select data from entries where collection = 'experience' and slug = 'proof-app'`)
  check('an uploaded experience image becomes the drawn one', entry[0].data.image === '/assets/illustrations/proof-mini-app.svg')
  check('the rest of the entry survives', entry[0].data.period === 'Feb 2026 — Present')
  const { rows: grid } = await db.query(`select content from block_translations where block_id = $1`, [bento.id])
  const after = grid[0].content
  check('a project card is matched by its key', after.projects[0].image === '/assets/illustrations/nexusroute-map.svg')
  check('a card with no image stays without one', after.projects[1].image === '')
  check('a tile is matched by the file it held', after.tiles[0].image === '/assets/illustrations/tile-performance.svg')
  check('a path set by hand is left alone', after.tiles[1].image === '/assets/mine.png' && after.illustrations.gamification === '/assets/mine.svg')
  check('the named illustration is repointed', after.illustrations.omnigrid === '/assets/illustrations/omnigrid-illustration.svg')
  check('the badges are not products and are not touched', after.badges[0].image === 'https://blob.example/media/badge.svg')
  check('the rest of the block survives', after.sectionLabel === 'Deep Dive')
}

// ---------------------------------------------------------------------------
// 6. Publishing
// ---------------------------------------------------------------------------
{
  const { rows } = await db.query(
    `insert into publications (payload, locales, checksum, author_id)
     values ('{"pages":[]}'::jsonb, array['en','ru'], 'sha256:1', $1) returning version`,
    [owner.id],
  )
  const first = Number(rows[0].version)
  const { rows: second } = await db.query(
    `insert into publications (payload, locales, checksum) values ('{"pages":[]}'::jsonb, array['en'], 'sha256:2') returning version`,
  )
  check('publications.version increments monotonically', Number(second[0].version) === first + 1)

  // The query the manifest and the publish route run, in the shape they run it.
  // `version::text` in the select list creates an output column of the same
  // name, and an unqualified `order by version` binds to *that* — sorting the
  // rows as strings, where '9' lands above '12'. The manifest served version 9
  // through three publishes before anyone noticed, because the site kept
  // rendering the copy baked into its bundle.
  while (Number((await db.query(`select max(version) as m from publications`)).rows[0].m) < 12) {
    await db.query(
      `insert into publications (payload, locales, checksum) values ('{"pages":[]}'::jsonb, array['en'], 'sha256:n')`,
    )
  }
  const { rows: latest } = await db.query(
    `select version::text, checksum from publications order by publications.version desc limit 1`,
  )
  const { rows: [{ m: actualMax }] } = await db.query(`select max(version) as m from publications`)
  // The same shape guards placement. A new block lands halfway between its
  // neighbours, and the neighbour is found with `select position::text … order
  // by position` — where an unqualified order binds to the cast output column
  // and sorts 2 above 10. Every page here has more than ten of something.
  {
    // A position where text order and number order disagree: as strings,
    // '3000' sorts above '10000'. Without one, the check passes either way.
    await db.query(
      `insert into blocks (page_id, type, position, anchor_id)
       values ($1, 'contact_cta', 10000, 'contact')`,
      [page.id],
    )
    const { rows: worst } = await db.query(
      `select position::text from blocks where deleted_at is null
        order by position desc limit 1`,
    )
    const { rows: right } = await db.query(
      `select position::text from blocks where deleted_at is null
        order by blocks.position desc limit 1`,
    )
    const { rows: [{ m }] } = await db.query(
      `select max(position)::text as m from blocks where deleted_at is null`,
    )
    check(
      'the last block is found by number, not by string order',
      Number(right[0].position) === Number(m),
      `qualified gave ${right[0].position}, unqualified gives ${worst[0].position}, newest is ${m}`,
    )
  }

  check(
    'latest publication is found by number, not by string order',
    Number(latest[0].version) === Number(actualMax),
    `got ${latest[0].version}, newest is ${actualMax}`,
  )
}

{
  // 0008 narrowed the accent enum. The walk has to reach values nested in arrays
  // of runs, and leave prose alone — a body of copy is free to say "crimson".
  const legacy = {
    tagline: [
      { text: 'Building interfaces', accent: 'none' },
      { text: 'engineering precision', accent: 'crimson' },
      { text: 'and visual storytelling', accent: 'bright' },
    ],
    body: 'The palette was crimson before it was green.',
  }
  await db.query(
    `insert into block_translations (block_id, locale, content) values ($1, 'ru', $2::jsonb)`,
    [hero.id, JSON.stringify(legacy)],
  )
  await db.exec(readFileSync(join(root, 'migrations', '0008_two_tones.sql'), 'utf8'))

  const { rows } = await db.query(
    `select content from block_translations where block_id = $1 and locale = 'ru'`,
    [hero.id],
  )
  const after = rows[0].content
  check(
    'retired accents are rewritten wherever they are nested',
    after.tagline.map((run) => run.accent).join(',') === 'main,highlight,main',
    `got ${after.tagline.map((run) => run.accent).join(',')}`,
  )
  check(
    'prose that mentions a retired accent is left alone',
    after.body === legacy.body,
    `got ${after.body}`,
  )
  check(
    'the text of every run survives the walk',
    after.tagline.map((run) => run.text).join('|') === legacy.tagline.map((run) => run.text).join('|'),
  )
}

{
  // 0009 takes the number out of the eyebrow. The row it must not touch is a
  // section that is not a case study, and a label whose trailing digits are
  // part of the copy.
  const { rows: study } = await db.query(
    `insert into blocks (page_id, type, position) values ($1, 'merch', 9000) returning id`,
    [page.id],
  )
  await db.query(
    `insert into block_translations (block_id, locale, content) values ($1, 'en', $2::jsonb)`,
    [study[0].id, JSON.stringify({ sectionLabel: 'Case Study 02', title: 'MerchForge' })],
  )
  await db.query(
    `insert into block_translations (block_id, locale, content) values ($1, 'ru', $2::jsonb)`,
    [study[0].id, JSON.stringify({ sectionLabel: 'Кейс 02', title: 'MerchForge' })],
  )
  const { rows: other } = await db.query(
    `insert into blocks (page_id, type, position) values ($1, 'capabilities', 9100) returning id`,
    [page.id],
  )
  await db.query(
    `insert into block_translations (block_id, locale, content) values ($1, 'en', $2::jsonb)`,
    [other[0].id, JSON.stringify({ sectionLabel: 'Selected Work 2026', title: 'Capabilities' })],
  )

  await db.exec(readFileSync(join(root, 'migrations', '0009_case_study_number_is_position.sql'), 'utf8'))

  const labelOf = async (id, locale) => {
    const { rows } = await db.query(
      `select content ->> 'sectionLabel' as label from block_translations where block_id = $1 and locale = $2`,
      [id, locale],
    )
    return rows[0].label
  }
  check('the number leaves the case study eyebrow', (await labelOf(study[0].id, 'en')) === 'Case Study')
  check('every locale, not just the one', (await labelOf(study[0].id, 'ru')) === 'Кейс')
  check(
    'a section that is not a case study keeps its digits',
    (await labelOf(other[0].id, 'en')) === 'Selected Work 2026',
  )
  // 0010 drops the seeded category colours without disturbing anything else in
  // the block — the skills sit in the same object.
  const { rows: skills } = await db.query(
    `insert into blocks (page_id, type, position) values ($1, 'skills', 9200) returning id`,
    [page.id],
  )
  const before = {
    sectionLabel: 'Expertise',
    categories: [
      { name: 'Frontend Core', color: '#B51A2B', skills: [{ name: 'React.js', level: 95 }] },
      { name: 'Platform & AI', color: '#6C3AED', skills: [{ name: 'Docker', level: 70 }] },
    ],
  }
  await db.query(
    `insert into block_translations (block_id, locale, content) values ($1, 'en', $2::jsonb)`,
    [skills[0].id, JSON.stringify(before)],
  )

  await db.exec(
    readFileSync(join(root, 'migrations', '0010_category_colours_follow_the_palette.sql'), 'utf8'),
  )

  const { rows } = await db.query(
    `select content from block_translations where block_id = $1 and locale = 'en'`,
    [skills[0].id],
  )
  const after = rows[0].content
  check(
    'every category colour is dropped',
    after.categories.every((category) => !('color' in category)),
    JSON.stringify(after.categories),
  )
  check(
    'the skills inside each category survive',
    after.categories[0].skills[0].name === 'React.js' && after.categories[1].skills[0].level === 70,
  )
  check('the rest of the block is untouched', after.sectionLabel === 'Expertise')
}

{
  // 0021 points each skill at the case study that shows it. The skills block
  // above was planted after the migration set ran, so the file is replayed;
  // then a proof typed by hand is planted and the file replayed again.
  const file = readFileSync(join(root, 'migrations', '0021_skills_say_where_they_were_used.sql'), 'utf8')
  await db.exec(file)
  const {
    rows: [skills],
  } = await db.query(
    `select b.id from blocks b join block_translations t on t.block_id = b.id
      where b.type = 'skills' and t.locale = 'en' and t.content ? 'categories'`,
  )
  const read = async () => {
    const { rows } = await db.query(`select content from block_translations where block_id = $1 and locale = 'en'`, [skills.id])
    return rows[0].content
  }
  let content = await read()
  const react = content.categories[0].skills[0]
  const docker = content.categories[1].skills[0]
  check('a skill a study shows gets its proof and a link', react.proof === 'NexusRoute' && react.proofHref === '/work/logistics', JSON.stringify(react))
  check('a skill nothing shows is left without one', !('proof' in docker), JSON.stringify(docker))
  check('levels and names survive the walk', react.level === 95 && docker.name === 'Docker')

  content.categories[0].skills[0].proof = 'Typed by hand'
  await db.query(`update block_translations set content = $2::jsonb where block_id = $1 and locale = 'en'`, [skills.id, JSON.stringify(content)])
  await db.exec(file)
  content = await read()
  check('a proof typed by hand outranks the seeded one', content.categories[0].skills[0].proof === 'Typed by hand')
}

{
  // 0013 seeds the menu. The assertion that matters is what it stores: a page
  // slug and a section, never an address — an address would look identical
  // until someone renamed the page, and then point at nothing.
  const { rows } = await db.query(
    `select slug, data from entries where collection = 'navigation' order by position`,
  )
  // Eight from 0013, and Writing from 0020 — slotted between Projects and
  // Automation without renumbering either.
  check('the menu is seeded', rows.length === 9, `got ${rows.length}`)
  const order = rows.map((row) => row.slug)
  check(
    'writing sits between the projects and the automation',
    order.indexOf('writing') === order.indexOf('projects') + 1 && order.indexOf('automation') === order.indexOf('writing') + 1,
    order.join(','),
  )
  check(
    'no item stores an address',
    rows.every((row) => !JSON.stringify(row.data).includes('/')),
    JSON.stringify(rows.map((r) => r.data)),
  )
  // 0013 pointed Contact at the chrome, where the terminal lived; 0023 moved
  // the terminal to a page of its own and the item followed it. (0031 then
  // drops the item's section: the page is the whole address.)
  check(
    'the contact item follows the terminal to its own page',
    rows.find((row) => row.slug === 'contact')?.data.page === 'contact',
    JSON.stringify(rows.find((row) => row.slug === 'contact')?.data),
  )

  const { rows: labels } = await db.query(
    `select t.locale, t.data from entry_translations t
       join entries e on e.id = t.entry_id
      where e.collection = 'navigation' and e.slug = 'about'`,
  )
  check('both languages are seeded', labels.length === 2, `got ${labels.length}`)
  check(
    'the Russian label is Russian',
    labels.find((row) => row.locale === 'ru')?.data.label === 'Обо мне',
  )
}

{
  // 0023 moves the terminal off the chrome page and onto contact, puts a call
  // to action above it and a footer on the chrome. No terminal existed when the
  // migration set ran, so one is planted on `site` and the file replayed.
  const {
    rows: [site],
  } = await db.query(`select id from pages where slug = 'site'`)
  const {
    rows: [terminal],
  } = await db.query(
    `insert into blocks (page_id, type, position, anchor_id) values ($1, 'terminal_footer', 1000, 'terminal') returning id`,
    [site.id],
  )
  const file = readFileSync(join(root, 'migrations', '0023_a_footer_and_a_contact_page.sql'), 'utf8')
  await db.exec(file)
  await db.exec(file)
  const { rows: moved } = await db.query(
    `select p.slug, b.position from blocks b join pages p on p.id = b.page_id where b.id = $1`,
    [terminal.id],
  )
  check('the terminal is moved to the contact page, not recreated', moved[0].slug === 'contact' && Number(moved[0].position) === 2000)
  const { rows: contact } = await db.query(
    `select b.type, b.position from blocks b join pages p on p.id = b.page_id
      where p.slug = 'contact' and b.deleted_at is null and b.type in ('kit_cta_banner', 'terminal_footer')
      order by b.position`,
  )
  check('a call to action sits above it, once', contact.map((row) => row.type).join(',') === 'kit_cta_banner,terminal_footer')
  // Live rows only: 0049, in the migration set, deleted the banner the set's own 0023 placed.
  const { rows: cta } = await db.query(
    `select t.locale, t.content from block_translations t join blocks b on b.id = t.block_id
      where b.type = 'kit_cta_banner' and b.anchor_id = 'contact' and b.deleted_at is null`,
  )
  check('with no About block to copy a CV from, the second button is dropped', cta.length === 2 && cta.every((row) => row.content.secondaryLabel === ''))
  const { rows: chrome } = await db.query(
    `select b.type from blocks b join pages p on p.id = b.page_id where p.slug = 'site' and b.deleted_at is null`,
  )
  check('the chrome page holds the footer and nothing else', chrome.map((row) => row.type).join(',') === 'site_footer')
}

{
  // 0016 places the recruiter card on the home page. The migration set runs
  // before the fixtures create that page, so it is replayed here against one
  // — which also proves the replay is safe.
  const file = readFileSync(join(root, 'migrations', '0016_a_recruiter_can_hire_from_the_first_screen.sql'), 'utf8')
  await db.exec(file)
  await db.exec(file)
  const { rows: cards } = await db.query(
    `select id, position, settings from blocks where page_id = $1 and type = 'recruiter_cta' and deleted_at is null`,
    [page.id],
  )
  check('the recruiter card is placed once, however often the file runs', cards.length === 1, `got ${cards.length}`)
  check('it sits between the numbers and the closing call', Number(cards[0]?.position) === 2500)
  check(
    'with no About block to copy from, the CV link is empty rather than invented',
    cards[0]?.settings.cvHref === '',
    JSON.stringify(cards[0]?.settings),
  )
  const { rows: copy } = await db.query(
    `select locale, content, status from block_translations where block_id = $1 order by locale`,
    [cards[0]?.id],
  )
  check('both languages are written', copy.length === 2, `got ${copy.length}`)
  check('as ready, not draft', copy.every((row) => row.status === 'ready'))
  check('three reasons, in Russian too', copy.find((row) => row.locale === 'ru')?.content.points.length === 3)
}

{
  // 0017 writes the five decisions sections, but only over an empty one: copy
  // written by hand in the admin outranks the seeded copy. The migration set
  // ran before any detail block existed, so it is replayed against two — one
  // untouched, one with an English heading already written.
  const { rows: details } = await db.query(
    `insert into blocks (page_id, type, position) values ($1, 'proof_detail', 9300), ($1, 'merch_detail', 9400) returning id, type`,
    [page.id],
  )
  const merch = details.find((row) => row.type === 'merch_detail')
  const proof = details.find((row) => row.type === 'proof_detail')
  await db.query(
    `insert into block_translations (block_id, locale, content) values ($1, 'en', '{"title":"Hand-written"}'::jsonb)`,
    [merch.id],
  )
  await db.exec(readFileSync(join(root, 'migrations', '0017_case_studies_say_why.sql'), 'utf8'))

  const copyOf = async (id, locale) => {
    const { rows } = await db.query(
      `select content, status from block_translations where block_id = $1 and locale = $2`,
      [id, locale],
    )
    return rows[0]
  }
  const proofEn = await copyOf(proof.id, 'en')
  const proofRu = await copyOf(proof.id, 'ru')
  check('an untouched study gets its decisions', proofEn?.content.decisions?.length === 4, JSON.stringify(proofEn))
  check('in both languages', proofRu?.content.title === 'Проверить тренировку, когда никто не смотрит')
  check('marked ready, so the admin does not flag it as a draft', proofEn?.status === 'ready' && proofRu?.status === 'ready')
  check('the numbers read the same in every language', proofRu?.content.metrics[0].value === proofEn?.content.metrics[0].value)
  check('a heading written by hand is left alone', (await copyOf(merch.id, 'en'))?.content.title === 'Hand-written')
  check('while the language nobody wrote is still seeded', (await copyOf(merch.id, 'ru'))?.content.decisions?.length === 2)
}

{
  // 0020 makes the writing page whole: a title for the tab, one block, and
  // three placeholder articles that name themselves as such.
  const { rows: pages } = await db.query(`select id, seo from pages where slug = 'writing'`)
  check('the writing page exists with a title in both languages', pages.length === 1 && pages[0].seo.en?.title && pages[0].seo.ru?.title)
  await db.exec(readFileSync(join(root, 'migrations', '0020_a_place_to_write.sql'), 'utf8'))
  const { rows: blocks } = await db.query(
    `select id from blocks where page_id = $1 and type = 'kit_writing' and deleted_at is null`,
    [pages[0]?.id],
  )
  check('one writing block, however often the file runs', blocks.length === 1)
  const { rows: copy } = await db.query(`select locale, status, content from block_translations where block_id = $1`, [blocks[0]?.id])
  check('three placeholder posts per language, saved as drafts', copy.length === 2 && copy.every((row) => row.status === 'draft' && row.content.posts.length === 3))
  check('no placeholder links anywhere', copy.every((row) => row.content.posts.every((post) => post.href === '')))
}

{
  // The page route merges seo with `||` rather than replacing it, so a request
  // carrying one locale must not drop the other. It is a shallow merge, which
  // is right for whole locales and wrong for half of one — asserted both ways
  // so the limit is written down rather than assumed.
  const { rows: seoPage } = await db.query(
    `insert into pages (slug, status, seo) values ('seo-merge', 'published', $1::jsonb) returning id`,
    [JSON.stringify({ en: { title: 'English' }, ru: { title: 'Русский' } })],
  )
  await db.query(
    `update pages set seo = seo || $2::jsonb where id = $1`,
    [seoPage[0].id, JSON.stringify({ en: { title: 'Changed' } })],
  )
  const { rows: merged } = await db.query(`select seo from pages where id = $1`, [seoPage[0].id])
  check('the other locale survives a one-locale write', merged[0].seo.ru?.title === 'Русский')
  check('the written locale is replaced', merged[0].seo.en?.title === 'Changed')
}

{
  // 0018 places the testimonials block on the work overview, which 0012 made,
  // so the migration set already placed it; replaying the file proves it is
  // placed once.
  const {
    rows: [work],
  } = await db.query(`select id from pages where slug = 'work'`)
  await db.exec(readFileSync(join(root, 'migrations', '0018_proof_next_to_the_work_it_proves.sql'), 'utf8'))
  const { rows: placed } = await db.query(
    `select id, position from blocks where page_id = $1 and type = 'testimonials' and deleted_at is null`,
    [work.id],
  )
  check('the references sit once under the grid, however often the file runs', placed.length === 1 && Number(placed[0].position) === 3000)
  const { rows: copy } = await db.query(
    `select locale, status, content from block_translations where block_id = $1 order by locale`,
    [placed[0]?.id],
  )
  check('three placeholder quotes in each language', copy.length === 2 && copy.every((row) => row.content.quotes.length === 3))
  check('saved as drafts, so the admin shows them as unfinished', copy.every((row) => row.status === 'draft'))
  check(
    'every placeholder says it is one',
    copy.every((row) => row.content.quotes.every((q) => /replace before launch|заменить до запуска/.test(q.quote))),
  )
}

{
  // History must survive the author's account being removed.
  await db.query(`insert into revisions (entity_type, entity_id, locale, data, author_id) values ('block', $1, 'en', '{}'::jsonb, $2)`, [hero.id, owner.id])
  await db.query(`delete from admin_users where id = $1`, [owner.id])
  const { rows } = await db.query(`select author_id from revisions where entity_id = $1`, [hero.id])
  check('revisions outlive their author', rows.length === 1 && rows[0].author_id === null)
  const { rows: sessionRows } = await db.query(`select 1 from sessions`)
  check('deleting a user cascades to their sessions', sessionRows.length === 0)
}

{
  // 0019 hides the Vibe Coding section on About and places a card under the
  // Experience timeline. No such section existed when the migration set ran,
  // so one is planted and the file replayed.
  const {
    rows: [about],
  } = await db.query(`select id from pages where slug = 'about'`)
  const {
    rows: [vibe],
  } = await db.query(
    `insert into blocks (page_id, type, position) values ($1, 'vibecoding', 2000) returning id`,
    [about.id],
  )
  const file = readFileSync(join(root, 'migrations', '0019_the_founder_story_is_evidence.sql'), 'utf8')
  await db.exec(file)
  await db.exec(file)
  const { rows: hidden } = await db.query(`select is_visible, deleted_at from blocks where id = $1`, [vibe.id])
  check('the founder section is hidden, not deleted', hidden[0].is_visible === false && hidden[0].deleted_at === null)
  const { rows: cards } = await db.query(
    `select b.id, b.position, b.settings from blocks b join pages p on p.id = b.page_id
      where p.slug = 'experience' and b.type = 'cta_banner' and b.anchor_id = 'proof-app' and b.deleted_at is null`,
  )
  check('one card under the timeline, however often the file runs', cards.length === 1 && Number(cards[0].position) === 2000)
  check('it points at the case study', cards[0]?.settings.href === '/work/proof')
  const { rows: copy } = await db.query(`select locale from block_translations where block_id = $1`, [cards[0]?.id])
  check('in both languages', copy.length === 2)
}

{
  // 0025 places five sections on home and about and hides the logo marquee.
  // Home did not exist when the migration set ran, so the file is replayed.
  const {
    rows: [aboutPage],
  } = await db.query(`select id from pages where slug = 'about'`)
  await db.query(`insert into blocks (page_id, type, position) values ($1, 'tech_marquee', 3000)`, [aboutPage.id])
  const file = readFileSync(join(root, 'migrations', '0025_home_and_about_say_more.sql'), 'utf8')
  await db.exec(file)
  await db.exec(file)
  const placed = async (slug) => {
    const { rows } = await db.query(
      `select b.type from blocks b join pages p on p.id = b.page_id
        where p.slug = $1 and b.deleted_at is null and b.is_visible and b.type like 'kit_%' order by b.position`,
      [slug],
    )
    return rows.map((row) => row.type).join(',')
  }
  check('home gets the band and the services, once', (await placed('home')) === 'kit_big_marquee,kit_services')
  check('about gets process, tools and questions, once', (await placed('about')) === 'kit_process,kit_tool_stack,kit_faq')
  const { rows: marquee } = await db.query(
    `select is_visible, deleted_at from blocks where page_id = $1 and type = 'tech_marquee'`,
    [aboutPage.id],
  )
  check('the logo marquee is hidden, not deleted', marquee[0].is_visible === false && marquee[0].deleted_at === null)
  const { rows: copy } = await db.query(
    `select b.type, t.locale, t.status, t.content from block_translations t join blocks b on b.id = t.block_id
      where b.type in ('kit_big_marquee','kit_services','kit_process','kit_tool_stack','kit_faq') and b.deleted_at is null`,
  )
  // Live rows only, for the same reason as 0023's banner above.
  check('every section is written in both languages', copy.length === 10)
  check('the questions are drafts — two answers are placeholders', copy.filter((row) => row.type === 'kit_faq').every((row) => row.status === 'draft'))
  check('everything else is ready', copy.filter((row) => row.type !== 'kit_faq').every((row) => row.status === 'ready'))
  check(
    'every placeholder says it is one',
    copy.filter((row) => row.type === 'kit_faq').every((row) => row.content.items.filter((item) => /Placeholder|Заглушка/.test(item.a)).length === 3),
  )
  check('sixteen tools, the schema ceiling', copy.find((row) => row.type === 'kit_tool_stack')?.content.tools.length === 16)
}

{
  // 0026 places the last seven promoted sections on work, skills and
  // experience. All three pages come from 0012, so the migration set already
  // placed them. 0033 has soft-deleted five of those since, and the first replay
  // places them again, so it takes a second replay to prove they're placed once.
  const sectionsSql = readFileSync(join(root, 'migrations', '0026_work_skills_and_experience_say_more.sql'), 'utf8')
  await db.exec(sectionsSql)
  await db.exec(sectionsSql)
  const placed = async (slug) => {
    const { rows } = await db.query(
      `select b.type from blocks b join pages p on p.id = b.page_id
        where p.slug = $1 and b.deleted_at is null and b.type like 'kit_%' order by b.position`,
      [slug],
    )
    return rows.map((row) => row.type).join(',')
  }
  check('work gets the band, the feed, press, awards and the reel, in that order', (await placed('work')) === 'kit_stats_marquee,kit_visual_feed,kit_press,kit_awards,kit_show_reel')
  check('skills gets the comparison', (await placed('skills')) === 'kit_compare_table')
  check('experience gets the milestones', (await placed('experience')) === 'kit_timeline')
  const { rows: copy } = await db.query(
    `select b.type, t.locale, t.status, t.content from block_translations t join blocks b on b.id = t.block_id
      where b.deleted_at is null
        and b.type in ('kit_stats_marquee','kit_visual_feed','kit_press','kit_awards','kit_show_reel','kit_compare_table','kit_timeline')`,
  )
  check('seven sections, two languages each', copy.length === 14)
  const drafts = copy.filter((row) => ['kit_press', 'kit_awards', 'kit_show_reel'].includes(row.type))
  check('press, awards and the reel are drafts', drafts.every((row) => row.status === 'draft'))
  check('and say so in their own text', drafts.every((row) => /Placeholder|PLACEHOLDER|Заглушка|ЗАГЛУШКА/.test(JSON.stringify(row.content))))
  check('the rest are ready', copy.filter((row) => !drafts.includes(row)).every((row) => row.status === 'ready'))
  check('every feed tile is a drawn illustration', copy.filter((row) => row.type === 'kit_visual_feed').every((row) => row.content.tiles.every((tile) => tile.image.startsWith('/assets/illustrations/'))))
  check('the comparison never marks the other column as lacking what this profile lacks', copy.filter((row) => row.type === 'kit_compare_table').every((row) => row.content.rows.every((r) => r.a === true)))
}

{
  // 0027 strips three chrome switches from the site settings row. The row did
  // not exist when the migration set ran, so one is planted with all three
  // keys and the file replayed — twice, because a second run must be a no-op.
  await db.query(
    `insert into settings (key, value)
     values ('site', '{"grain":true,"dynamicGrid":false,"cursor":true,"navIndicator":"gooey"}'::jsonb)
     on conflict (key) do update set value = excluded.value`,
  )
  const file = readFileSync(join(root, 'migrations', '0027_the_ambient_layer_is_gone.sql'), 'utf8')
  await db.exec(file)
  await db.exec(file)
  const {
    rows: [site],
  } = await db.query(`select value from settings where key = 'site'`)
  check(
    'the ambient switches are gone from the site row',
    !('grain' in site.value) && !('dynamicGrid' in site.value) && !('cursor' in site.value),
    JSON.stringify(site.value),
  )
  check('the nav indicator survives', site.value.navIndicator === 'gooey')
}

{
  // 0028 lets a retired file keep its bytes until no recent publication names
  // it. `purged_at` is the only thing that tells a retired row with bytes from
  // one without, so a fresh delete must leave it null for the sweep to find.
  const {
    rows: [row],
  } = await db.query(
    `insert into media (storage_key, url, mime, deleted_at)
     values ('retired.png', 'https://store/retired.png', 'image/png', now())
     returning purged_at`,
  )
  check('a freshly retired file awaits the sweep', row.purged_at === null)
}

{
  // 0029 turns URLs of library files into `media:<id>`. Planted after the
  // migration set ran, then the file replayed — twice, since a second run must
  // find nothing left to convert.
  const {
    rows: [file],
  } = await db.query(
    `insert into media (storage_key, url, mime) values ('crown.svg', 'https://store/media/crown.svg', 'image/svg+xml') returning id`,
  )
  const {
    rows: [block],
  } = await db.query(
    `insert into blocks (page_id, type, position, settings) values ($1, 'bento_grid', 7000, $2) returning id`,
    [
      page.id,
      JSON.stringify({
        badge: 'https://store/media/crown.svg',
        note: 'see https://store/media/crown.svg?v=2',
        legacy: '/assets/illustrations/omnigrid.svg',
      }),
    ],
  )
  const sql = readFileSync(join(root, 'migrations', '0029_content_names_files_by_id.sql'), 'utf8')
  await db.exec(sql)
  await db.exec(sql)
  const {
    rows: [after],
  } = await db.query(`select settings from blocks where id = $1`, [block.id])
  check('a library URL becomes a reference to its file', after.settings.badge === `media:${file.id}`, JSON.stringify(after.settings))
  check('a URL inside a longer string is left alone', after.settings.note === 'see https://store/media/crown.svg?v=2')
  check('a path into the public folder is left alone', after.settings.legacy === '/assets/illustrations/omnigrid.svg')
}

{
  // 0031: menu items lose their section, and a link to a section becomes the
  // path of its page. Planted after the set ran, then replayed twice.
  const {
    rows: [contactPage],
  } = await db.query(`insert into pages (slug, status) values ('reach-me', 'published') returning id`)
  await db.query(
    `insert into blocks (page_id, type, position, anchor_id) values ($1, 'contact_cta', 1000, 'reach-me-cta')`,
    [contactPage.id],
  )
  const {
    rows: [linking],
  } = await db.query(
    `insert into blocks (page_id, type, position, settings) values ($1, 'kit_cta_banner', 9500, $2) returning id`,
    [
      page.id,
      JSON.stringify({ primaryHref: '#reach-me-cta', accent: '#9AE316', note: 'see #reach-me-cta below' }),
    ],
  )
  const {
    rows: [item],
  } = await db.query(
    `insert into entries (collection, slug, position, data)
     values ('navigation', 'reach-me', 9500, '{"page":"reach-me","anchor":"reach-me-cta","external":""}') returning id`,
  )
  const sql = readFileSync(join(root, 'migrations', '0031_the_menu_links_pages_not_sections.sql'), 'utf8')
  await db.exec(sql)
  await db.exec(sql)
  const {
    rows: [after],
  } = await db.query(`select settings from blocks where id = $1`, [linking.id])
  const {
    rows: [menu],
  } = await db.query(`select data from entries where id = $1`, [item.id])
  check('a link to a section becomes the path of its page', after.settings.primaryHref === '/reach-me', JSON.stringify(after.settings))
  check('a colour and a hash inside a sentence are left alone', after.settings.accent === '#9AE316' && after.settings.note === 'see #reach-me-cta below')
  check('a menu item keeps its page and loses its section', menu.data.page === 'reach-me' && !('anchor' in menu.data), JSON.stringify(menu.data))
}

// ---------------------------------------------------------------------------
// 0032: the profile facts have one home
// ---------------------------------------------------------------------------
{
  const {
    rows: [seeded],
  } = await db.query(`select value from settings where key = 'profile'`)
  check('the profile is seeded', seeded?.value?.name === 'Norayr Avetisyan', JSON.stringify(seeded?.value?.name))
  check('the seed holds every role', seeded?.value?.roles?.length === 7, String(seeded?.value?.roles?.length))

  await db.query(`update settings set value = jsonb_set(value, '{availability}', '"Edited by hand"') where key = 'profile'`)
  await db.exec(readFileSync(join(root, 'migrations', '0032_the_profile_facts_have_one_home.sql'), 'utf8'))
  const {
    rows: [after],
  } = await db.query(`select value from settings where key = 'profile'`)
  check('running it again keeps a hand edit', after.value.availability === 'Edited by hand')
}

// ---------------------------------------------------------------------------
// 0033: what nothing places any more
// ---------------------------------------------------------------------------
{
  const removed = [
    'vibecoding',
    'skills',
    'workflow',
    'recruiter_cta',
    'gallery',
    'metrics',
    'cta_banner',
    'portfolio_section',
    'kit_stats_marquee',
    'kit_services',
    'kit_pricing',
    'kit_press',
    'kit_awards',
    'kit_big_marquee',
    'kit_show_reel',
    'kit_timeline',
    'kit_visual_feed',
  ]
  const kept = [
    'kit_process',
    'kit_faq',
    'kit_compare_table',
    'kit_tool_stack',
    'kit_cta_banner',
    'kit_writing',
    'tech_marquee',
    'projects_intro',
    'bento_grid',
    'hero',
    'testimonials',
    'case_study',
  ]
  const {
    rows: [page],
  } = await db.query(`insert into pages (slug, status) values ('what-goes', 'published') returning id`)

  const place = async (type, isVisible, position) => {
    const {
      rows: [row],
    } = await db.query(
      `insert into blocks (page_id, type, position, is_visible) values ($1, $2, $3, $4) returning id`,
      [page.id, type, position, isVisible],
    )
    return row.id
  }

  const gone = []
  for (const [index, type] of removed.entries()) {
    gone.push(await place(type, index % 2 === 0, 1000 + index))
  }
  const stay = []
  for (const [index, type] of kept.entries()) {
    stay.push(await place(type, true, 2000 + index))
  }
  const {
    rows: [earlier],
  } = await db.query(
    `insert into blocks (page_id, type, position, deleted_at)
     values ($1, 'kit_pricing', 3000, '2026-01-01T00:00:00Z') returning id`,
    [page.id],
  )

  const sql = readFileSync(join(root, 'migrations', '0033_what_nothing_places_any_more.sql'), 'utf8')
  await db.exec(sql)

  const {
    rows: [removedLeft],
  } = await db.query(
    `select count(*)::int as n from blocks where deleted_at is null and type = any($1::text[])`,
    [removed],
  )
  const {
    rows: [goneDeleted],
  } = await db.query(`select count(*)::int as n from blocks where id = any($1::uuid[]) and deleted_at is not null`, [gone])
  const {
    rows: [stayLive],
  } = await db.query(`select count(*)::int as n from blocks where id = any($1::uuid[]) and deleted_at is null`, [stay])
  check('no live row of a removed type is left, hidden or not', removedLeft.n === 0, String(removedLeft.n))
  check('every removed row was soft-deleted, not dropped', goneDeleted.n === removed.length, String(goneDeleted.n))
  check('the six kit sections and what /work and /about show stay', stayLive.n === kept.length, String(stayLive.n))

  const dates = async () =>
    (
      await db.query(
        `select id, deleted_at from blocks where id = any($1::uuid[]) order by id`,
        [[...gone, earlier.id]],
      )
    ).rows.map((row) => `${row.id} ${new Date(row.deleted_at).toISOString()}`)
  const first = await dates()
  await db.exec(sql)
  const second = await dates()
  check('a second run keeps every deleted date', first.join() === second.join())
  check(
    'a row deleted earlier keeps its own date',
    first.some((line) => line === `${earlier.id} 2026-01-01T00:00:00.000Z`),
  )
}

// ---------------------------------------------------------------------------
// 0034: the new site
// ---------------------------------------------------------------------------
{
  // The migration set ran before the fixtures made a site, and 0034 leaves a
  // database with no site alone. So it is replayed here, on what the fixtures
  // and the earlier replays left, and then once more to show a second run is
  // the same as the first.
  const file = readFileSync(join(root, 'migrations', '0034_the_new_site.sql'), 'utf8')
  await db.exec(file)

  const live = async (slug) =>
    (
      await db.query(
        `select b.type, b.anchor_id, b.is_visible, t.content
           from blocks b
           join pages p on p.id = b.page_id
           left join block_translations t on t.block_id = b.id and t.locale = 'en'
          where p.slug = $1 and b.deleted_at is null and b.is_visible
          order by b.position`,
        [slug],
      )
    ).rows

  const home = await live('home')
  check(
    'home is hero, numbers, case studies, demos, experience, contact',
    home.map((row) => row.type).join() === 'hero,impact_strip,work_index,work_index,experience,contact_cta',
    home.map((row) => row.type).join(),
  )
  check(
    'the hero leads with the thesis',
    home[0]?.content?.headline?.[0]?.text === 'Interfaces at scale,',
    JSON.stringify(home[0]?.content?.headline),
  )
  check('every number on the home page names its source', (home[1]?.content?.stats ?? []).every((stat) => stat.source))

  const about = await live('about')
  check(
    'about is the bio, the timeline, the stack and the questions',
    about.map((row) => row.type).join() === 'about,experience,stack,kit_faq',
    about.map((row) => row.type).join(),
  )

  const { rows: pages } = await db.query(`select slug, status from pages order by slug`)
  const status = Object.fromEntries(pages.map((row) => [row.slug, row.status]))
  check('the demos have their new addresses', ['nexusroute', 'omnigrid', 'filtergraph', 'merchforge'].every((name) => status[`demos/${name}`] === 'published'))
  check(
    'nothing is published at the old addresses',
    !['work/logistics', 'work/ecommerce', 'work/merch', 'work/omnigrid'].some((slug) => status[slug] === 'published'),
  )
  check('experience and skills are archived', status.experience === 'archived' && status.skills === 'archived')
  check('/contact is published', status.contact === 'published')

  const {
    rows: [replaced],
  } = await db.query(
    `select count(*)::int as n from blocks where deleted_at is null and type in ('tech_marquee', 'projects_intro', 'bento_grid')`,
  )
  check('nothing still places tech_marquee, projects_intro or bento_grid', replaced.n === 0, String(replaced.n))

  const { rows: menu } = await db.query(
    `select t.data ->> 'label' as label, e.data ->> 'page' as page
       from entries e join entry_translations t on t.entry_id = e.id and t.locale = 'en'
      where e.collection = 'navigation' and e.deleted_at is null and e.is_visible
      order by e.position`,
  )
  check(
    'the menu is Work, About and Contact, each a page',
    menu.map((row) => `${row.label}:${row.page}`).join() === 'Work:work,About:about,Contact:contact',
    menu.map((row) => `${row.label}:${row.page}`).join(),
  )

  const {
    rows: [theme],
  } = await db.query(`select value from settings where key = 'theme'`)
  check('the palette is D5 as it stood then, crimson on near-black', theme?.value?.accent === '#B51A2B' && theme?.value?.background === '#0a0a1a')

  // Only on the pages 0034 writes; a fixture can publish others.
  const written = ['home', 'work', 'about', 'contact', 'site', 'work/proof', 'demos/nexusroute', 'demos/omnigrid', 'demos/filtergraph', 'demos/merchforge']
  const { rows: russian } = await db.query(
    `select p.slug, b.type
       from block_translations t
       join blocks b on b.id = t.block_id
       join pages p on p.id = b.page_id
      where t.locale = 'ru' and b.deleted_at is null and b.is_visible and p.slug = any($1::text[])`,
    [written],
  )
  check('no old Russian copy overlays the new English', russian.length === 0, JSON.stringify(russian))

  const snapshot = async () =>
    (
      await db.query(
        `select b.id, b.position, b.is_visible, b.settings, t.content
           from blocks b left join block_translations t on t.block_id = b.id
          where b.deleted_at is null order by b.id, t.locale`,
      )
    ).rows.map((row) => JSON.stringify(row))
  const before = await snapshot()
  await db.exec(file)
  const after = await snapshot()
  check('a second run writes the same rows, and no new ones', before.join() === after.join())

  const {
    rows: [profile],
  } = await db.query(`select value from settings where key = 'profile'`)
  const vizogen = (profile?.value?.roles ?? []).find((role) => role.company === 'Vizogen')
  const mcp = (vizogen?.highlights ?? []).filter((item) => /custom MCP servers/.test(item.text))
  check('the Profile screen gains the Vizogen line facts.md gained, once', !vizogen || mcp.length === 1, JSON.stringify(vizogen?.highlights))
}

// ---------------------------------------------------------------------------
// 0035: three case studies
// ---------------------------------------------------------------------------
{
  // Like 0034, it leaves a database with no site alone, so it's replayed here
  // on what the fixtures and 0034's replay left, then once more.
  const file = readFileSync(join(root, 'migrations', '0035_three_case_studies.sql'), 'utf8')
  await db.exec(file)

  const live = async (slug) =>
    (
      await db.query(
        `select b.type, t.content
           from blocks b
           join pages p on p.id = b.page_id
           left join block_translations t on t.block_id = b.id and t.locale = 'en'
          where p.slug = $1 and b.deleted_at is null and b.is_visible
          order by b.position`,
        [slug],
      )
    ).rows

  const { rows: pages } = await db.query(
    `select slug, status, seo from pages where slug in ('work/proof', 'work/nova-prism', 'work/norav') order by slug`,
  )
  check(
    'the three case studies are published pages',
    pages.length === 3 && pages.every((page) => page.status === 'published'),
    JSON.stringify(pages.map((page) => [page.slug, page.status])),
  )
  check(
    'each has its own title and description',
    pages.every((page) => page.seo?.en?.title && page.seo?.en?.description),
  )

  const proof = await live('work/proof')
  check('Proof App is its widget, then its story', proof.map((row) => row.type).join() === 'proof,case_study', proof.map((row) => row.type).join())
  check("the story under the widget has no heading, so the widget's stays the page's one H1", proof[1]?.content?.title === '')

  const nova = await live('work/nova-prism')
  const norav = await live('work/norav')
  check('Nova Prism is one case study', nova.map((row) => row.type).join() === 'case_study', nova.map((row) => row.type).join())
  check('norav.dev is one case study', norav.map((row) => row.type).join() === 'case_study', norav.map((row) => row.type).join())
  check(
    'each new page opens with the title its card shows',
    nova[0]?.content?.title === 'Nova Prism' && norav[0]?.content?.title === 'norav.dev',
  )

  const stories = [proof[1], nova[0], norav[0]].map((row) => row?.content ?? {})
  const figures = stories.flatMap((story) => story.figures ?? [])
  // The videos these stories name left the site on 2026-12-18, and the files with them.
  const files = figures.map((figure) => figure.image)
  check(
    'every figure is a file in the site\'s public folder',
    files.every((path) => path.startsWith('/assets/case-studies/') && existsSync(join(root, '..', 'public', path))),
    files.filter((path) => !existsSync(join(root, '..', 'public', path))).join(),
  )
  check('every figure has alt text', figures.every((figure) => figure.alt.trim().length > 0))
  check('every clip has a poster', figures.filter((figure) => figure.video).every((figure) => figure.image))
  check('every story names three decisions', stories.every((story) => story.decisions?.length === 3))

  const text = JSON.stringify(stories) + JSON.stringify(pages.map((page) => page.seo))
  const banned = [/98\.4/, /92%/, /\b27 migrations\b/, /TON payments/i, /Web3/, /\bStaff\b/]
  check('nothing from "Do not use" in facts.md', banned.every((pattern) => !pattern.test(text)), banned.filter((pattern) => pattern.test(text)).join())
  const proofText = JSON.stringify(stories[0]) + JSON.stringify(pages.find((page) => page.slug === 'work/proof')?.seo)
  check('Proof App is never "in production" or "shipped"', !/\bin production\b|\bshipped\b/i.test(proofText))
  check('Proof App says it has no tests', /no automated tests/.test(stories[0].context ?? ''))

  const snapshot = async () =>
    (
      await db.query(
        `select b.id, b.position, b.is_visible, t.content
           from blocks b left join block_translations t on t.block_id = b.id
          where b.deleted_at is null order by b.id, t.locale`,
      )
    ).rows.map((row) => JSON.stringify(row))
  const before = await snapshot()
  await db.exec(file)
  const after = await snapshot()
  check('a second run writes the same rows, and no new ones', before.join() === after.join())
}

// ---------------------------------------------------------------------------
// 0036: the Lab on the home page
// ---------------------------------------------------------------------------
{
  // Replayed on what the fixtures and the replays above left, then once more.
  const file = readFileSync(join(root, 'migrations', '0036_the_lab_on_the_home_page.sql'), 'utf8')
  await db.exec(file)

  const { rows: home } = await db.query(
    `select b.type, b.anchor_id, b.settings, t.content
       from blocks b
       join pages p on p.id = b.page_id
       left join block_translations t on t.block_id = b.id and t.locale = 'en'
      where p.slug = 'home' and b.deleted_at is null and b.is_visible
      order by b.position`,
  )
  const types = home.map((row) => row.type)
  check(
    'the teaser sits after the experience list and before the contact block',
    types.indexOf('lab_teaser') === types.indexOf('experience') + 1 &&
      types.indexOf('lab_teaser') === types.indexOf('contact_cta') - 1,
    types.join(),
  )
  check('home has one teaser', types.filter((type) => type === 'lab_teaser').length === 1)
  const teaser = home.find((row) => row.type === 'lab_teaser')
  check('the teaser shows three exhibits and leads to /lab/', teaser?.settings?.count === 3 && teaser?.settings?.linkHref === '/lab/', JSON.stringify(teaser?.settings))
  check('the teaser has its heading and its link text', Boolean(teaser?.content?.title && teaser?.content?.linkLabel))

  const { rows: lab } = await db.query(
    `select e.slug, e.data, t.data as copy
       from entries e left join entry_translations t on t.entry_id = e.id and t.locale = 'en'
      where e.collection = 'lab' and e.deleted_at is null and e.is_visible
      order by e.position`,
  )
  check('the catalog holds nine exhibits, thermal, globe and axiom first', lab.length === 9 && lab.slice(0, 3).map((row) => row.slug).join() === 'thermal,globe,axiom', lab.map((row) => row.slug).join())
  check('every exhibit leads to its own place in the Lab', lab.every((row) => row.data.href === `/lab/#${row.slug}`))
  // The clips these rows name left the site on 2026-12-18, and the files with them.
  // So did the posters of globe, axiom and avatar, with their exhibits (0086).
  const media = lab.filter((row) => !['globe', 'axiom', 'avatar'].includes(row.slug)).map((row) => row.data.poster)
  check(
    "every poster of an exhibit still in the Lab is a file in the site's public folder",
    media.every((path) => path.startsWith('/assets/lab/') && existsSync(join(root, '..', 'public', path))),
    media.filter((path) => !existsSync(join(root, '..', 'public', path))).join(),
  )
  check('every exhibit has a poster, and the three on the home page a clip', lab.every((row) => row.data.poster) && lab.slice(0, 3).every((row) => row.data.clip))
  check('every exhibit has a title and its one line', lab.every((row) => row.copy?.title && row.copy?.line && row.copy.line.length <= 160))

  const snapshot = async () =>
    (
      await db.query(
        `select x.* from (
           select b.id::text, b.position, b.anchor_id, b.settings, t.content as copy
             from blocks b left join block_translations t on t.block_id = b.id
            where b.deleted_at is null
           union all
           select e.id::text, e.position, e.slug, e.data, t.data
             from entries e left join entry_translations t on t.entry_id = e.id
            where e.deleted_at is null
         ) x order by 1, 5::text`,
      )
    ).rows.map((row) => JSON.stringify(row))
  const before = await snapshot()
  await db.exec(file)
  const after = await snapshot()
  check('a second run writes the same rows, and no new ones', before.join() === after.join())
}

// ---------------------------------------------------------------------------
// 0037: facts that drifted
// ---------------------------------------------------------------------------
{
  // It ran before the fixtures and the replays above made the rows it changes, so it is
  // replayed here, then once more.
  const file = readFileSync(join(root, 'migrations', '0037_facts_that_drifted.sql'), 'utf8')
  const caseStudy = async () =>
    (
      await db.query(
        `select t.content
           from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
          where p.slug = 'work/norav' and b.type = 'case_study' and b.deleted_at is null and t.locale = 'en'`,
      )
    ).rows[0]?.content ?? {}
  const topics = async () =>
    ((await db.query(`select value -> 'knowsAbout' as topics from settings where key = 'profile'`)).rows[0]?.topics ?? []).map(
      (topic) => topic.name,
    )
  const floors = { 'automated tests: site, CMS and schema': ['594', '590+'], 'SQL migrations, append-only': ['35', '35+'] }
  const sentences = [
    ['Each of the 28 block types is a Zod schema in a shared package.', 'Each block type is a Zod schema in a shared package.'],
    ['There are 35 numbered SQL migrations, never edited once shipped.', 'There are 35+ numbered SQL migrations, never edited once shipped.'],
  ]

  // The profile 0032 writes was already there in the first pass, so Vue.js is gone by now; put it
  // back where 0032 had it to see this run take it out.
  const current = await topics()
  if (!current.includes('Vue.js')) {
    const restored = [...current.slice(0, 3), 'Vue.js', ...current.slice(3)].map((name) => ({ name }))
    await db.query(`update settings set value = jsonb_set(value, '{knowsAbout}', $1::jsonb) where key = 'profile'`, [
      JSON.stringify(restored),
    ])
  }
  const before = await caseStudy()
  const topicsBefore = await topics()
  await db.exec(file)
  const after = await caseStudy()
  const topicsAfter = await topics()

  check(
    'the copy 0035 wrote is there to change',
    Object.entries(floors).every(([label, [old]]) => before.metrics?.some((m) => m.label === label && m.value === old)) &&
      sentences.every(([old]) => before.decisions?.some((d) => d.body.includes(old))),
  )
  check(
    'the test and migration counts on /work/norav are floors, 590+ and 35+',
    Object.entries(floors).every(([label, [, floor]]) => after.metrics.some((m) => m.label === label && m.value === floor)),
    JSON.stringify(after.metrics),
  )
  check(
    'every other metric is untouched, in its order',
    JSON.stringify(after.metrics.map((m) => m.label)) === JSON.stringify(before.metrics.map((m) => m.label)) &&
      after.metrics.every((m, i) => (m.label in floors ? true : JSON.stringify(m) === JSON.stringify(before.metrics[i]))),
  )
  check(
    'the two decisions lose the block-type count and floor the migrations, and nothing else changes',
    JSON.stringify(after.decisions) ===
      JSON.stringify(
        before.decisions.map((d) => ({ ...d, body: sentences.reduce((body, [old, next]) => body.replace(old, next), d.body) })),
      ) && sentences.every(([old]) => !after.decisions.some((d) => d.body.includes(old))),
    JSON.stringify(after.decisions.map((d) => d.body.slice(0, 70))),
  )
  check(
    'the rest of the case study is untouched',
    JSON.stringify({ ...after, metrics: null, decisions: null }) === JSON.stringify({ ...before, metrics: null, decisions: null }),
  )
  check(
    'Vue.js is out of knowsAbout, and the rest keep their order',
    topicsBefore.includes('Vue.js') && JSON.stringify(topicsAfter) === JSON.stringify(topicsBefore.filter((name) => name !== 'Vue.js')),
    JSON.stringify(topicsAfter),
  )

  await db.exec(file)
  check(
    'a second run changes nothing',
    JSON.stringify(await caseStudy()) === JSON.stringify(after) && JSON.stringify(await topics()) === JSON.stringify(topicsAfter),
  )
}

// ---------------------------------------------------------------------------
// 0038: a new palette
// ---------------------------------------------------------------------------
{
  // The first pass ran it on a database with no site yet, where it does nothing. 0034's replay
  // above has written D5's old palette since, so this run has something to replace.
  const file = readFileSync(join(root, 'migrations', '0038_a_new_palette.sql'), 'utf8')
  const settings = async () =>
    Object.fromEntries((await db.query(`select key, value from settings order by key`)).rows.map((row) => [row.key, row.value]))

  const before = await settings()
  await db.exec(file)
  const after = await settings()

  check('there was an older palette to replace', before.theme?.accent === '#B51A2B', JSON.stringify(before.theme))
  check(
    'the palette is the owner\'s: green on deep navy, with a rust second accent',
    JSON.stringify(after.theme) === JSON.stringify({ accent: '#338316', secondary: '#C32C14', background: '#010123' }),
    JSON.stringify(after.theme),
  )
  check(
    'every other setting is untouched',
    JSON.stringify({ ...after, theme: null }) === JSON.stringify({ ...before, theme: null }),
  )

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await settings()) === JSON.stringify(after))
}

// ---------------------------------------------------------------------------
// 0039: a restore names the version it copied
// ---------------------------------------------------------------------------
{
  const { rows: [{ ordinary }] } = await db.query(
    `select count(*)::int as ordinary from publications where restored_from is null`,
  )
  const { rows: [{ total }] } = await db.query(`select count(*)::int as total from publications`)
  check('an ordinary publish names no source', ordinary === total && total > 0, `${ordinary} of ${total}`)

  const { rows: [source] } = await db.query(`select version from publications order by version limit 1`)
  const { rows: [copy] } = await db.query(
    `insert into publications (payload, locales, checksum, restored_from)
     values ('{"pages":[]}'::jsonb, array['en'], 'sha256:restored', $1)
     returning version, restored_from`,
    [source.version],
  )
  check(
    'a restore is a new row that names its source',
    Number(copy.version) > Number(source.version) && Number(copy.restored_from) === Number(source.version),
  )
  await expectError(
    'a restore cannot name a version that does not exist',
    () =>
      db.query(
        `insert into publications (payload, locales, checksum, restored_from)
         values ('{"pages":[]}'::jsonb, array['en'], 'sha256:nowhere', 999999)`,
      ),
    /foreign key/,
  )
}

// ---------------------------------------------------------------------------
// 0040: the CMS counts 30+ routes
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0040_the_cms_counts_30_plus_routes.sql'), 'utf8')
  const caseStudy = async () =>
    (
      await db.query(
        `select t.content
           from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
          where p.slug = 'work/norav' and b.type = 'case_study' and b.deleted_at is null and t.locale = 'en'`,
      )
    ).rows[0]?.content ?? {}
  const routes = (content) => content.metrics?.find((m) => m.label === 'API routes in the CMS')?.value

  const before = await caseStudy()
  await db.exec(file)
  const after = await caseStudy()

  check('0035\'s "28" routes are there to change', routes(before) === '28', routes(before))
  check('the routes on /work/norav are a floor, 30+', routes(after) === '30+', routes(after))
  check(
    'every other metric, and the rest of the case study, is untouched',
    JSON.stringify({ ...after, metrics: after.metrics.map((m) => (m.label === 'API routes in the CMS' ? null : m)) }) ===
      JSON.stringify({ ...before, metrics: before.metrics.map((m) => (m.label === 'API routes in the CMS' ? null : m)) }),
  )

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await caseStudy()) === JSON.stringify(after))
}

// ---------------------------------------------------------------------------
// 0041: the first post
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0041_the_first_post.sql'), 'utf8')
  const state = async () => {
    const one = async (sql) => (await db.query(sql)).rows
    return {
      posts: await one(`select p.slug, p.status, p.published_at, p.tags, t.locale, t.title, length(t.body_html) > 1000 as long_body
                          from posts p left join post_translations t on t.post_id = p.id
                         where p.deleted_at is null order by p.slug, t.locale`),
      writing: await one(`select status, seo -> 'en' as seo from pages where slug = 'writing'`),
      sections: await one(`select b.is_visible, t.locale, t.content
                             from blocks b join pages p on p.id = b.page_id
                             left join block_translations t on t.block_id = b.id
                            where p.slug = 'writing' and b.type = 'kit_writing' and b.deleted_at is null
                            order by t.locale`),
      menu: await one(`select e.is_visible, e.data, t.data as copy
                         from entries e left join entry_translations t on t.entry_id = e.id and t.locale = 'en'
                        where e.collection = 'navigation' and e.slug = 'writing' and e.deleted_at is null`),
      links: await one(`select t.content -> 'links' as links
                          from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
                         where p.slug = 'work/norav' and b.type = 'case_study' and b.deleted_at is null and t.locale = 'en'`),
    }
  }

  const before = await state()
  await db.exec(file)
  const after = await state()

  check('there was no post before', before.posts.length === 0, JSON.stringify(before.posts))
  check(
    'one published post, in English only, with its date and a full body',
    after.posts.length === 1 &&
      after.posts[0].slug === 'baked-content' &&
      after.posts[0].status === 'published' &&
      after.posts[0].published_at !== null &&
      after.posts[0].locale === 'en' &&
      after.posts[0].title === 'Why this site bakes its content into the build' &&
      after.posts[0].long_body,
    JSON.stringify(after.posts),
  )
  check(
    '/writing is published, with a description that names no placeholder topic',
    after.writing[0]?.status === 'published' && /how this site publishes/.test(after.writing[0]?.seo?.description ?? ''),
    JSON.stringify(after.writing),
  )
  const english = after.sections.find((row) => row.locale === 'en')
  check(
    'its one section is visible, and its English row names no placeholder',
    after.sections.length >= 1 &&
      after.sections.every((row) => row.is_visible) &&
      english?.content?.title === 'Notes on' &&
      !JSON.stringify(english.content).includes('Placeholder'),
    JSON.stringify(english?.content),
  )
  check(
    'Writing is a footer link only',
    after.menu.length === 1 && after.menu[0].is_visible && after.menu[0].data.footerOnly === true && after.menu[0].copy?.label === 'Writing',
    JSON.stringify(after.menu),
  )
  check(
    '/work/norav ends with a link to the post',
    after.links.length === 1 && after.links[0].links?.length === 1 && after.links[0].links[0].href === '/writing/baked-content',
    JSON.stringify(after.links),
  )

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await state()) === JSON.stringify(after))
}

// ---------------------------------------------------------------------------
// 0042: the site in Russian
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0042_the_site_in_russian.sql'), 'utf8')
  // The first pass ran on a database with no site, where only the period move applies.
  // Give this one a role with an English row and its period in its data, as production had.
  await db.exec(`
    insert into entries (collection, slug, position, data)
    values ('experience', 'fendr', 500, '{"period":"Sep 2026 — Present","stack":[],"image":""}'::jsonb)
    on conflict (collection, slug) where deleted_at is null do update set data = excluded.data;
    insert into entry_translations (entry_id, locale, data, status)
    select id, 'en', '{"role":"Frontend Engineer","company":"Fendr","type":"Yerevan","description":"Two web apps.","achievements":[]}'::jsonb, 'ready'
      from entries where collection = 'experience' and slug = 'fendr' and deleted_at is null
    on conflict (entry_id, locale) do update set data = excluded.data;
  `)
  const state = async () => {
    const rows = async (sql) => (await db.query(sql)).rows
    return {
      fendr: await rows(`select e.data, t.locale, t.data as copy from entries e join entry_translations t on t.entry_id = e.id
                          where e.collection = 'experience' and e.slug = 'fendr' and e.deleted_at is null order by t.locale`),
      hero: await rows(`select t.content from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
                         where p.slug = 'home' and b.type = 'hero' and b.deleted_at is null and t.locale = 'ru'`),
      titles: await rows(`select slug, seo -> 'ru' ->> 'title' as title from pages where seo ? 'ru' order by slug`),
      menu: await rows(`select e.slug, t.data ->> 'label' as label from entries e join entry_translations t on t.entry_id = e.id
                         where e.collection = 'navigation' and t.locale = 'ru' and e.deleted_at is null order by e.slug`),
      english: await rows(`select t.content from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
                            where p.slug = 'home' and b.type = 'hero' and b.deleted_at is null and t.locale = 'en'`),
    }
  }

  const before = await state()
  await db.exec(file)
  const after = await state()

  const en = (rows) => rows.find((row) => row.locale === 'en')
  const ru = (rows) => rows.find((row) => row.locale === 'ru')
  check('a role kept its period in its data before', before.fendr[0]?.data?.period === 'Sep 2026 — Present', JSON.stringify(before.fendr))
  check(
    'the period is copy now: in the English row, and gone from the data',
    en(after.fendr)?.copy?.period === 'Sep 2026 — Present' && !('period' in (en(after.fendr)?.data ?? {})),
    JSON.stringify(after.fendr),
  )
  check('the role has a Russian row with its own period', ru(after.fendr)?.copy?.period === 'сен 2026 — сейчас', JSON.stringify(ru(after.fendr)))
  check(
    "the hero's Russian row holds only what it translates",
    after.hero.length === 1 && after.hero[0].content.headline?.[0]?.text === 'Масштабные интерфейсы' && !('primaryHref' in after.hero[0].content),
    JSON.stringify(after.hero),
  )
  check("the hero's English row is untouched", JSON.stringify(after.english) === JSON.stringify(before.english))
  check(
    'the home page has a Russian title',
    after.titles.some((row) => row.slug === 'home' && row.title === 'Норайр Аветисян — Senior Fullstack Engineer'),
    JSON.stringify(after.titles),
  )
  check('the menu says Work, About and Contact in Russian', ['Работы', 'Обо мне', 'Контакты'].every((label) => after.menu.some((row) => row.label === label)), JSON.stringify(after.menu))

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await state()) === JSON.stringify(after))
}

// ---------------------------------------------------------------------------
// 0043: LCP under a second
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0043_lcp_under_a_second.sql'), 'utf8')
  const rows = async () =>
    Object.fromEntries(
      (
        await db.query(
          `select t.locale, t.content
             from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
            where p.slug = 'work/norav' and b.type = 'case_study' and b.deleted_at is null and t.locale in ('en', 'ru')`,
        )
      ).rows.map((row) => [row.locale, row.content]),
    )
  const LABEL = { en: 'LCP on mobile, home page', ru: 'LCP на мобильном, главная' }
  const lcp = (content, locale) => content?.metrics?.find((m) => m.label === LABEL[locale])?.value
  // Everything but the two fields 0043 rewrites.
  const rest = (content) => ({
    ...content,
    outcome: null,
    metrics: content.metrics.map((m) => (Object.values(LABEL).includes(m.label) ? { label: m.label } : m)),
  })

  const before = await rows()
  await db.exec(file)
  const after = await rows()

  check('0035 and 0042 left LCP at 1.3 s in both languages', lcp(before.en, 'en') === '1.3s' && lcp(before.ru, 'ru') === '1,3 с', JSON.stringify([lcp(before.en, 'en'), lcp(before.ru, 'ru')]))
  check('the metric is a bound, in both languages', lcp(after.en, 'en') === '<1s' && lcp(after.ru, 'ru') === '<1 с', JSON.stringify([lcp(after.en, 'en'), lcp(after.ru, 'ru')]))
  check(
    'the outcome says under a second, in both languages',
    after.en.outcome.includes('with LCP under a second.') &&
      after.ru.outcome.includes('LCP — меньше секунды.') &&
      !/1[.,]3 se|1,3 сек/.test(after.en.outcome + after.ru.outcome),
    JSON.stringify([after.en.outcome, after.ru.outcome]),
  )
  check(
    'the outcome is otherwise word for word',
    after.en.outcome === before.en.outcome.replace('with LCP at 1.3 seconds.', 'with LCP under a second.') &&
      after.ru.outcome === before.ru.outcome.replace('LCP — 1,3 секунды.', 'LCP — меньше секунды.'),
  )
  check(
    'every other field and metric is untouched',
    JSON.stringify(rest(after.en)) === JSON.stringify(rest(before.en)) && JSON.stringify(rest(after.ru)) === JSON.stringify(rest(before.ru)),
  )

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await rows()) === JSON.stringify(after))
}

// ---------------------------------------------------------------------------
// 0044: the footer links to the Lab
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0044_the_footer_links_to_the_lab.sql'), 'utf8')
  const state = async () =>
    (
      await db.query(
        `select e.slug, e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status
           from entries e left join entry_translations t on t.entry_id = e.id
          where e.collection = 'navigation' and e.deleted_at is null
          order by e.position, e.slug, t.locale`,
      )
    ).rows
  const lab = (rows) => rows.filter((row) => row.slug === 'lab')

  const before = await state()
  await db.exec(file)
  const after = await state()

  // Section 1 applied 0044 to an empty database, before the fixtures gave it a hero.
  check('the first pass, on a database with no site, added no Lab link', lab(before).length === 0, JSON.stringify(lab(before)))
  check(
    "the Lab is a visible footer-only link to /lab/, which the site's router doesn't serve",
    lab(after).length === 2 &&
      lab(after).every(
        (row) => row.is_visible && row.data.page === '' && row.data.external === '/lab/' && row.data.footerOnly === true,
      ),
    JSON.stringify(lab(after)),
  )
  check(
    'it says Lab in English and in Russian, ready to publish',
    JSON.stringify(lab(after).map((row) => [row.locale, row.copy?.label, row.status])) ===
      JSON.stringify([
        ['en', 'Lab', 'ready'],
        ['ru', 'Lab', 'ready'],
      ]),
    JSON.stringify(lab(after)),
  )
  const writing = after.find((row) => row.slug === 'writing')
  // bigint arrives as a string, which would compare letter by letter.
  check(
    'it comes after Writing',
    Boolean(writing) && Number(lab(after)[0]?.position) > Number(writing.position),
    JSON.stringify([writing?.position, lab(after)[0]?.position]),
  )
  check(
    'no other link, hidden ones included, shares its place, so the order is never a tie',
    !before.some((row) => row.position === lab(after)[0]?.position),
    JSON.stringify(before.filter((row) => row.position === lab(after)[0]?.position).map((row) => row.slug)),
  )
  check('every other link is untouched', JSON.stringify(after.filter((row) => row.slug !== 'lab')) === JSON.stringify(before))

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await state()) === JSON.stringify(after))
}

// ---------------------------------------------------------------------------
// 0045: the publish pipeline diagram
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0045_the_publish_pipeline_diagram.sql'), 'utf8')
  const rows = async () =>
    Object.fromEntries(
      (
        await db.query(
          `select t.locale, t.content
             from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
            where p.slug = 'work/norav' and b.type = 'case_study' and b.deleted_at is null and t.locale in ('en', 'ru')`,
        )
      ).rows.map((row) => [row.locale, row.content]),
    )
  const without = (content, ...keys) => Object.fromEntries(Object.entries(content).filter(([key]) => !keys.includes(key)))

  const before = await rows()
  await db.exec(file)
  const after = await rows()

  check(
    'no row named a diagram before',
    !('diagram' in before.en) && !('diagram' in before.ru) && !before.en.diagramCaption && !before.ru.diagramCaption,
    JSON.stringify([before.en.diagram, before.ru.diagram]),
  )
  check(
    'English names the publish pipeline and captions it',
    after.en.diagram === 'publish-pipeline' && after.en.diagramCaption === 'How a publish reaches the page',
    JSON.stringify([after.en.diagram, after.en.diagramCaption]),
  )
  check(
    'Russian captions it and leaves the drawing to English, since `diagram` is not translated',
    !('diagram' in after.ru) && after.ru.diagramCaption === 'Как публикация попадает на страницу',
    JSON.stringify(after.ru),
  )
  check(
    'every other field is untouched',
    JSON.stringify(without(after.en, 'diagram', 'diagramCaption')) === JSON.stringify(without(before.en, 'diagram', 'diagramCaption')) &&
      JSON.stringify(without(after.ru, 'diagramCaption')) === JSON.stringify(without(before.ru, 'diagramCaption')),
  )

  await db.exec(
    `update block_translations t set content = t.content || '{"diagramCaption": "Edited since"}'
       from blocks b join pages p on p.id = b.page_id
      where t.block_id = b.id and p.slug = 'work/norav' and b.type = 'case_study' and t.locale = 'ru'`,
  )
  const edited = await rows()
  await db.exec(file)
  check('a second run changes nothing, an edit made since included', JSON.stringify(await rows()) === JSON.stringify(edited))

  await db.exec(
    `update block_translations t set content = (t.content - 'diagram') || '{"diagramCaption": "Typed first"}'
       from blocks b join pages p on p.id = b.page_id
      where t.block_id = b.id and p.slug = 'work/norav' and b.type = 'case_study' and t.locale = 'en'`,
  )
  await db.exec(file)
  const typed = await rows()
  check(
    'an English caption typed before the run is kept, and the drawing is still named',
    typed.en.diagram === 'publish-pipeline' && typed.en.diagramCaption === 'Typed first',
    JSON.stringify([typed.en.diagram, typed.en.diagramCaption]),
  )
}

// ---------------------------------------------------------------------------
// 0046: the queue and contract diagrams
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0046_the_queue_and_contract_diagrams.sql'), 'utf8')
  const STUDIES = {
    'work/proof': {
      diagram: 'judging-queue',
      en: 'How the phone gets its verdict, before and after the queue',
      ru: 'Как телефон получает вердикт: до очереди и после',
    },
    'work/nova-prism': {
      diagram: 'api-contract',
      en: 'The contract the API registers its routes from',
      ru: 'Контракт, по которому API регистрирует маршруты',
    },
  }
  const KEYS = ['diagram', 'diagramCaption']
  // Every case study's rows, keyed "slug locale", so the other studies can be checked untouched.
  const rows = async () =>
    Object.fromEntries(
      (
        await db.query(
          `select p.slug, t.locale, t.content
             from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
            where b.type = 'case_study' and b.deleted_at is null and t.locale in ('en', 'ru')
            order by p.slug, t.locale`,
        )
      ).rows.map((row) => [`${row.slug} ${row.locale}`, row.content]),
    )
  const without = (content, ...keys) => Object.fromEntries(Object.entries(content).filter(([key]) => !keys.includes(key)))
  const studyRow = (slug, locale) => `${slug} ${locale}`

  const before = await rows()
  await db.exec(file)
  const after = await rows()

  for (const [slug, study] of Object.entries(STUDIES)) {
    const [en, ru] = [after[studyRow(slug, 'en')], after[studyRow(slug, 'ru')]]
    const [wasEn, wasRu] = [before[studyRow(slug, 'en')], before[studyRow(slug, 'ru')]]
    check(
      `${slug}: both rows are there, and neither named a diagram before`,
      Boolean(wasEn && wasRu) && !('diagram' in wasEn) && !('diagram' in wasRu) && !wasEn.diagramCaption && !wasRu.diagramCaption,
      JSON.stringify([wasEn?.diagram, wasRu?.diagram]),
    )
    check(
      `${slug}: English names ${study.diagram} and captions it`,
      en?.diagram === study.diagram && en?.diagramCaption === study.en,
      JSON.stringify([en?.diagram, en?.diagramCaption]),
    )
    check(
      `${slug}: Russian captions it and leaves the drawing to English`,
      Boolean(ru) && !('diagram' in ru) && ru.diagramCaption === study.ru,
      JSON.stringify(ru),
    )
  }
  check(
    'every other field, and every other case study, is untouched',
    Object.keys(after).length === Object.keys(before).length &&
      Object.entries(before).every(([key, content]) => {
        const studied = key.split(' ')[0] in STUDIES
        return studied
          ? JSON.stringify(without(after[key], ...KEYS)) === JSON.stringify(without(content, ...KEYS))
          : JSON.stringify(after[key]) === JSON.stringify(content)
      }),
  )

  await db.exec(
    `update block_translations t set content = t.content || '{"diagramCaption": "Edited since"}'
       from blocks b join pages p on p.id = b.page_id
      where t.block_id = b.id and p.slug = 'work/nova-prism' and b.type = 'case_study' and t.locale = 'ru'`,
  )
  const edited = await rows()
  await db.exec(file)
  check('a second run changes nothing, an edit made since included', JSON.stringify(await rows()) === JSON.stringify(edited))

  await db.exec(
    `update block_translations t set content = (t.content - 'diagram') || '{"diagramCaption": "Typed first"}'
       from blocks b join pages p on p.id = b.page_id
      where t.block_id = b.id and p.slug = 'work/proof' and b.type = 'case_study' and t.locale = 'en'`,
  )
  await db.exec(file)
  const typed = (await rows())[studyRow('work/proof', 'en')]
  check(
    'an English caption typed before the run is kept, and the drawing is still named',
    typed.diagram === 'judging-queue' && typed.diagramCaption === 'Typed first',
    JSON.stringify([typed.diagram, typed.diagramCaption]),
  )

  await db.exec(
    `update block_translations t set content = t.content || '{"diagram": "publish-pipeline"}'
       from blocks b join pages p on p.id = b.page_id
      where t.block_id = b.id and p.slug = 'work/nova-prism' and b.type = 'case_study' and t.locale = 'en'`,
  )
  await db.exec(file)
  const chosen = (await rows())[studyRow('work/nova-prism', 'en')]
  check('a drawing chosen before the run is kept', chosen.diagram === 'publish-pipeline', chosen.diagram)

  const {
    rows: [gone],
  } = await db.query(
    `insert into blocks (page_id, type, position, deleted_at)
     select id, 'case_study', 9000, now() from pages where slug = 'work/proof' returning id`,
  )
  await db.query(`insert into block_translations (block_id, locale, content) values ($1, 'en', '{}'::jsonb), ($1, 'ru', '{}'::jsonb)`, [gone.id])
  await db.exec(file)
  const left = (await db.query(`select content from block_translations where block_id = $1`, [gone.id])).rows
  check(
    'a deleted case study on the same page is left alone',
    left.length === 2 && left.every((row) => JSON.stringify(row.content) === '{}'),
    JSON.stringify(left),
  )
  await db.query(`delete from blocks where id = $1`, [gone.id])
}

// ---------------------------------------------------------------------------
// 0047: each number links to its proof, and each role has dates
// ---------------------------------------------------------------------------
{
  // It ran before the fixtures and 0034's replay made the strip, so it is
  // replayed here, then once more. Production's older roles came from the
  // first seed, not a migration, so the ones missing here are planted first.
  const file = readFileSync(join(root, 'migrations', '0047_each_number_links_to_its_proof_and_each_role_has_dates.sql'), 'utf8')
  const PROOF = ['/about', '/about', '/about', '/work/proof']
  const DATES = {
    fendr: ['2026-09', undefined],
    'proof-app': ['2025-11', '2026-06'],
    vizogen: ['2025-09', '2026-02'],
    'mts-web-services': ['2024-02', '2025-06'],
    appfox: ['2023-09', '2024-01'],
    'tirsoft-lead': ['2020-05', '2023-09'],
    'tirsoft-frontend': ['2018-08', '2020-05'],
  }
  const onStrip = `from blocks b join pages p on p.id = b.page_id
      where t.block_id = b.id and p.slug = 'home' and b.type = 'impact_strip' and b.deleted_at is null and t.locale = 'en'`
  const strip = async () =>
    Object.fromEntries(
      (
        await db.query(
          `select t.locale, t.content
             from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
            where p.slug = 'home' and b.type = 'impact_strip' and b.deleted_at is null
            order by t.locale`,
        )
      ).rows.map((row) => [row.locale, row.content]),
    )
  // Every live entry's data, keyed "collection slug", so the rest can be checked untouched.
  const entries = async () =>
    Object.fromEntries(
      (await db.query(`select collection, slug, data from entries where deleted_at is null order by collection, slug`)).rows.map(
        (row) => [`${row.collection} ${row.slug}`, row.data],
      ),
    )
  const omit = (object, ...keys) => Object.fromEntries(Object.entries(object).filter(([key]) => !keys.includes(key)))
  const unlinked = (content) => ({ ...content, stats: content.stats.map((stat) => omit(stat, 'href')) })

  await db.query(
    `insert into entries (collection, slug, position, data)
     select 'experience', slug, 8000 + place, '{"stack": [{"name": "React"}], "image": ""}'::jsonb
       from unnest($1::text[]) with ordinality as planted (slug, place)
      where not exists (select 1 from entries e where e.collection = 'experience' and e.slug = planted.slug and e.deleted_at is null)`,
    [Object.keys(DATES)],
  )
  const [stripBefore, entriesBefore] = [await strip(), await entries()]
  await db.exec(file)
  const [stripAfter, entriesAfter] = [await strip(), await entries()]

  check(
    'the English strip holds its four numbers, none linked yet',
    stripBefore.en?.stats?.length === 4 && stripBefore.en.stats.every((stat) => !('href' in stat)),
    JSON.stringify(stripBefore.en?.stats),
  )
  check(
    'each number links to the page that proves it',
    JSON.stringify(stripAfter.en.stats.map((stat) => stat.href)) === JSON.stringify(PROOF),
    JSON.stringify(stripAfter.en.stats.map((stat) => stat.href)),
  )
  check(
    'the links go in the English row alone, since `href` is not translated',
    JSON.stringify(stripAfter.ru) === JSON.stringify(stripBefore.ru),
    JSON.stringify(stripAfter.ru),
  )
  check('every other field of the strip is untouched', JSON.stringify(unlinked(stripAfter.en)) === JSON.stringify(unlinked(stripBefore.en)))
  for (const [slug, [start, end]] of Object.entries(DATES)) {
    const [was, now] = [entriesBefore[`experience ${slug}`], entriesAfter[`experience ${slug}`]]
    check(
      `${slug}: had no dates, and now runs from ${start} to ${end ?? 'the present'}`,
      Boolean(was && now) && !('start' in was) && !('end' in was) && now.start === start && (end ? now.end === end : !('end' in now)),
      JSON.stringify([was?.start, was?.end, now?.start, now?.end]),
    )
  }
  check(
    'every other field of every entry is untouched',
    Object.keys(entriesAfter).length === Object.keys(entriesBefore).length &&
      Object.entries(entriesBefore).every(
        ([key, data]) => JSON.stringify(omit(entriesAfter[key], 'start', 'end')) === JSON.stringify(data),
      ),
  )

  await db.exec(`update block_translations t set content = jsonb_set(t.content, '{stats,1,href}', '""') ${onStrip}`)
  await db.exec(`update entries set data = (data - 'end') || '{"start": "2025-10"}' where collection = 'experience' and slug = 'vizogen'`)
  await db.exec(`update entries set data = data || '{"end": "2024-02"}' where collection = 'experience' and slug = 'appfox'`)
  await db.exec(`update entries set data = data || '{"start": "", "end": ""}' where collection = 'experience' and slug = 'tirsoft-lead'`)
  const edited = JSON.stringify([await strip(), await entries()])
  await db.exec(file)
  check(
    'a second run changes nothing: a link or dates cleared by hand stay cleared, and dates typed by hand are kept',
    JSON.stringify([await strip(), await entries()]) === edited,
  )

  await db.exec(
    `update block_translations t
        set content = jsonb_set(t.content, '{stats}', (
              select jsonb_agg(stat - 'href' order by place desc)
                from jsonb_array_elements(t.content -> 'stats') with ordinality as s (stat, place)))
       ${onStrip}`,
  )
  await db.exec(file)
  const reordered = (await strip()).en.stats
  check(
    'a strip reordered since gets no link meant for another number',
    JSON.stringify(reordered.map((stat) => stat.value)) === '[70,50,10,8]' && reordered.every((stat) => !('href' in stat)),
    JSON.stringify(reordered),
  )
  await db.query(`update block_translations t set content = $1 ${onStrip}`, [stripAfter.en])

  const {
    rows: [gone],
  } = await db.query(
    `insert into entries (collection, slug, position, data, deleted_at) values ('experience', 'appfox', 9000, '{}', now()) returning id`,
  )
  await db.exec(file)
  const left = (await db.query(`select data from entries where id = $1`, [gone.id])).rows[0]
  check('a deleted role with the same slug is left alone', JSON.stringify(left?.data) === '{}', JSON.stringify(left))
  await db.query(`delete from entries where id = $1`, [gone.id])
}

// ---------------------------------------------------------------------------
// 0048: the contact block tells the time in Yerevan
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0048_the_contact_block_tells_the_time_in_yerevan.sql'), 'utf8')
  const COPY = {
    en: { timeLabel: 'Time in Yerevan', timeAhead: '{gap} ahead of you', timeBehind: '{gap} behind you', timeSame: 'the same as yours' },
    ru: {
      timeLabel: 'Время в Ереване',
      timeAhead: 'на {gap} позже, чем у вас',
      timeBehind: 'на {gap} раньше, чем у вас',
      timeSame: 'как у вас',
    },
  }
  const KEYS = Object.keys(COPY.en)
  // Every live block's rows, keyed "slug type locale", so the rest can be checked untouched.
  const rows = async () =>
    Object.fromEntries(
      (
        await db.query(
          `select p.slug, b.type, t.locale, t.content
             from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
            where b.deleted_at is null
            order by p.slug, b.type, t.locale, b.id`,
        )
      ).rows.map((row) => [`${row.slug} ${row.type} ${row.locale}`, row.content]),
    )
  const contact = (all) => Object.entries(all).filter(([key]) => /^(home|contact) contact_cta (en|ru)$/.test(key))
  const omit = (content, keys) => Object.fromEntries(Object.entries(content).filter(([key]) => !keys.includes(key)))
  const onContact = (slug, locale) => `from blocks b join pages p on p.id = b.page_id
      where t.block_id = b.id and p.slug = '${slug}' and b.type = 'contact_cta' and b.deleted_at is null and t.locale = '${locale}'`

  // Production holds the Russian row on both pages (0042); the fixtures have none on the home page's block, so it is planted.
  await db.query(
    `insert into block_translations (block_id, locale, content)
     select b.id, 'ru', t.content
       from blocks b join pages p on p.id = b.page_id join block_translations t on t.block_id = b.id and t.locale = 'en'
      where p.slug in ('home', 'contact') and b.type = 'contact_cta' and b.deleted_at is null
     on conflict (block_id, locale) do nothing`,
  )
  const before = await rows()
  await db.exec(file)
  const after = await rows()

  check(
    'the home page and /contact each hold the block in both languages, none with a time line yet',
    contact(before).length === 4 && contact(before).every(([, content]) => KEYS.every((key) => !content[key])),
    JSON.stringify(contact(before).map(([key]) => key)),
  )
  check(
    "each row gets its language's label and comparisons",
    contact(after).every(([key, content]) => {
      const locale = key.endsWith(' en') ? 'en' : 'ru'
      return KEYS.every((field) => content[field] === COPY[locale][field])
    }),
    JSON.stringify(contact(after).map(([key, content]) => [key, content.timeLabel])),
  )
  check(
    'every other field and row is untouched',
    Object.keys(after).length === Object.keys(before).length &&
      Object.entries(after).every(([key, content]) => JSON.stringify(omit(content, KEYS)) === JSON.stringify(omit(before[key], KEYS))) &&
      Object.entries(after)
        .filter(([key]) => !/^(home|contact) contact_cta (en|ru)$/.test(key))
        .every(([key, content]) => JSON.stringify(content) === JSON.stringify(before[key])),
  )

  await db.exec(`update block_translations t set content = t.content || '{"timeLabel": "Edited since"}' ${onContact('contact', 'ru')}`)
  const edited = await rows()
  const stamps = async () =>
    (
      await db.query(
        `select t.updated_at from block_translations t join blocks b on b.id = t.block_id join pages p on p.id = b.page_id
          where p.slug in ('home', 'contact') and b.type = 'contact_cta' order by b.id, t.locale`,
      )
    ).rows.map((row) => String(row.updated_at))
  const stampedBefore = await stamps()
  await db.exec(file)
  check('a second run changes nothing, an edit made since included', JSON.stringify(await rows()) === JSON.stringify(edited))
  check('a row with nothing left to fill is not written at all', JSON.stringify(await stamps()) === JSON.stringify(stampedBefore))

  await db.exec(
    `update block_translations t
        set content = (t.content - 'timeAhead' - 'timeBehind' - 'timeSame') || '{"timeLabel": "Typed first", "timeSame": ""}'
       ${onContact('home', 'en')}`,
  )
  await db.exec(file)
  const typed = (await rows())['home contact_cta en']
  check(
    'a label typed before the run is kept, and empty or missing comparisons are filled',
    typed.timeLabel === 'Typed first' &&
      typed.timeAhead === COPY.en.timeAhead &&
      typed.timeBehind === COPY.en.timeBehind &&
      typed.timeSame === COPY.en.timeSame,
    JSON.stringify(typed),
  )
}

// ---------------------------------------------------------------------------
// 0049: six block types nothing places
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0049_six_block_types_nothing_places.sql'), 'utf8')
  const removed = ['capabilities', 'proof_detail', 'kit_process', 'kit_cta_banner', 'kit_compare_table', 'kit_tool_stack']
  const kept = ['kit_faq', 'kit_writing', 'testimonials', 'case_study', 'logistics_detail', 'contact_cta']

  // Every live block of another type, so the run can be shown to touch nothing else.
  const live = async () =>
    (
      await db.query(`select id from blocks where deleted_at is null and type <> all($1::text[]) order by id`, [removed])
    ).rows.map((row) => row.id)
  const othersBefore = await live()

  const planted = { gone: [], stay: [] }
  for (const status of ['published', 'draft']) {
    const {
      rows: [page],
    } = await db.query(`insert into pages (slug, status) values ($1, $2) returning id`, [`s23-${status}`, status])
    for (const [index, type] of [...removed, ...kept].entries()) {
      const {
        rows: [block],
      } = await db.query(
        `insert into blocks (page_id, type, position, is_visible) values ($1, $2, $3, $4) returning id`,
        [page.id, type, index, index % 2 === 0],
      )
      for (const locale of ['en', 'ru']) {
        await db.query(`insert into block_translations (block_id, locale, content) values ($1, $2, '{"title": "x"}')`, [
          block.id,
          locale,
        ])
      }
      planted[removed.includes(type) ? 'gone' : 'stay'].push(block.id)
    }
  }
  const {
    rows: [page],
  } = await db.query(`select id from pages where slug = 's23-draft'`)
  const {
    rows: [earlier],
  } = await db.query(
    `insert into blocks (page_id, type, position, deleted_at) values ($1, 'kit_process', 99, '2026-01-01T00:00:00Z') returning id`,
    [page.id],
  )

  await db.exec(file)

  const count = async (where, params) => (await db.query(`select count(*)::int as n from blocks where ${where}`, params)).rows[0].n
  check(
    'no live row of the six types is left, on a published page or a draft, hidden or not',
    (await count(`deleted_at is null and type = any($1::text[])`, [removed])) === 0,
  )
  check(
    'each was soft-deleted, its rows in both languages kept',
    (await count(`id = any($1::uuid[]) and deleted_at is not null`, [planted.gone])) === planted.gone.length &&
      (await db.query(`select count(*)::int as n from block_translations where block_id = any($1::uuid[])`, [planted.gone]))
        .rows[0].n ===
        planted.gone.length * 2,
  )
  check(
    'FAQ, writing, testimonials and the live types stay',
    (await count(`id = any($1::uuid[]) and deleted_at is null`, [planted.stay])) === planted.stay.length,
  )
  const othersAfter = await live()
  check(
    'every other live block is untouched',
    othersBefore.every((id) => othersAfter.includes(id)),
    `${othersBefore.filter((id) => !othersAfter.includes(id)).length} gone`,
  )

  const dates = async () =>
    (
      await db.query(`select id, deleted_at from blocks where id = any($1::uuid[]) order by id`, [[...planted.gone, earlier.id]])
    ).rows.map((row) => `${row.id} ${new Date(row.deleted_at).toISOString()}`)
  const first = await dates()
  await db.exec(file)
  check('a second run keeps every deleted date', first.join() === (await dates()).join())
  check('a row deleted earlier keeps its own date', first.includes(`${earlier.id} 2026-01-01T00:00:00.000Z`))
}

// ---------------------------------------------------------------------------
// 0050: the night portrait
// ---------------------------------------------------------------------------
{
  // 0038's block above wrote green on deep navy, so this run has a saved theme to replace.
  const file = readFileSync(join(root, 'migrations', '0050_the_night_portrait.sql'), 'utf8')
  const settings = async () =>
    Object.fromEntries((await db.query(`select key, value from settings order by key`)).rows.map((row) => [row.key, row.value]))

  const before = await settings()
  await db.exec(file)
  const after = await settings()

  check('there was a saved palette to replace', before.theme?.accent === '#338316', JSON.stringify(before.theme))
  check(
    "the palette is comp B's: coral on the photo's ground, with a green dot",
    JSON.stringify(after.theme) === JSON.stringify({ accent: '#FF6A4D', secondary: '#6FD08C', background: '#0F131E' }),
    JSON.stringify(after.theme),
  )
  check(
    'every other setting is untouched',
    JSON.stringify({ ...after, theme: null }) === JSON.stringify({ ...before, theme: null }),
  )

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await settings()) === JSON.stringify(after))

  const { rows: [{ heroes }] } = await db.query(`select count(*)::int as heroes from blocks where type = 'hero' and deleted_at is null`)
  await db.exec(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null`)
  await db.exec(`update settings set value = '{"accent":"#338316","secondary":"#C32C14","background":"#010123"}'::jsonb where key = 'theme'`)
  await db.exec(file)
  check(
    'a database with no live hero keeps its theme',
    (await settings()).theme?.accent === '#338316',
    `${heroes} heroes hidden for the run`,
  )
}

// ---------------------------------------------------------------------------
// 0051: the Lab moves to the footer
// ---------------------------------------------------------------------------
{
  // 0036's block above put a teaser on the home page; 0012's put the footer and the terminal on `site`.
  const file = readFileSync(join(root, 'migrations', '0051_the_lab_moves_to_the_footer.sql'), 'utf8')
  const live = async (slug) =>
    (
      await db.query(
        `select b.id, b.type, b.anchor_id, b.settings, b.version, b.position::float as position
           from blocks b join pages p on p.id = b.page_id
          where p.slug = $1 and b.deleted_at is null
          order by b.position`,
        [slug],
      )
    ).rows
  const footerBlock = (await live('site')).find((row) => row.type === 'site_footer')
  if (!footerBlock) {
    await db.query(
      `insert into blocks (page_id, type, position) select id, 'site_footer', 500 from pages where slug = 'site'`,
    )
  }
  const teaser = (await live('home')).find((row) => row.type === 'lab_teaser')
  const copy = async (id) =>
    (await db.query(`select locale, content, status from block_translations where block_id = $1 order by locale`, [id])).rows
  const words = await copy(teaser.id)

  await db.exec(file)
  const site = await live('site')
  const moved = site.find((row) => row.type === 'lab_teaser')

  check('there was a teaser on the home page to move', Boolean(teaser))
  check('the home page has no teaser now', !(await live('home')).some((row) => row.type === 'lab_teaser'))
  check('the same block sits on `site`, with its settings and anchor', moved?.id === teaser.id && JSON.stringify(moved.settings) === JSON.stringify(teaser.settings) && moved.anchor_id === teaser.anchor_id)
  check(
    'it sits after the footer and before the terminal',
    site.map((row) => row.type).join() === 'site_footer,lab_teaser,terminal_footer',
    site.map((row) => `${row.type}@${row.position}`).join(),
  )
  check('its words are untouched in every language', JSON.stringify(await copy(teaser.id)) === JSON.stringify(words))
  check('its version went up by one, so a stale editor gets a conflict', moved?.version === teaser.version + 1)

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await live('site')) === JSON.stringify(site))

  // A teaser placed on the home page again isn't stacked beside the one in the footer.
  const {
    rows: [again],
  } = await db.query(
    `insert into blocks (page_id, type, position, settings) select id, 'lab_teaser', 99000, '{"count":3,"linkHref":"/lab/"}'::jsonb from pages where slug = 'home' returning id`,
  )
  await db.exec(file)
  check(
    'a second teaser stays where it was, and the footer keeps one',
    Boolean(again) &&
      (await live('home')).some((row) => row.id === again.id) &&
      (await live('site')).filter((row) => row.type === 'lab_teaser').length === 1,
  )

  await db.exec(`update pages set slug = 'site-away' where slug = 'site'`)
  await db.exec(`update blocks set deleted_at = now() where id = '${moved.id}'`)
  await db.exec(file)
  check('a database with no `site` page keeps its teaser where it is', (await live('home')).some((row) => row.id === again.id))
  await db.exec(`update pages set slug = 'site' where slug = 'site-away'`)

  // The anchor is unique on a page: a block on `site` holding it already keeps the teaser at home, without an error.
  await db.exec(`update blocks set anchor_id = 'lab' where id = '${again.id}'`)
  const {
    rows: [holder],
  } = await db.query(
    `insert into blocks (page_id, type, position, anchor_id) select id, 'site_footer', 99000, 'lab' from pages where slug = 'site' returning id`,
  )
  let clash = null
  try {
    await db.exec(file)
  } catch (error) {
    clash = error
  }
  check(
    'a block on `site` that holds the anchor already keeps the teaser at home, without an error',
    clash === null && (await live('home')).some((row) => row.id === again.id),
    clash?.message,
  )
  await db.exec(`update blocks set deleted_at = now() where id in ('${holder.id}', '${again.id}')`)
}

// ---------------------------------------------------------------------------
// 0052: the home page's case studies as cards
// ---------------------------------------------------------------------------
{
  // 0034's block above put a case-study list and a demo list on the home page and on `/work`.
  const file = readFileSync(join(root, 'migrations', '0052_the_case_studies_as_cards.sql'), 'utf8')
  const lists = async () =>
    (
      await db.query(
        `select p.slug, b.id, b.anchor_id, b.settings, b.version
           from blocks b join pages p on p.id = b.page_id
          where b.type = 'work_index' and b.deleted_at is null
          order by p.slug, b.position`,
      )
    ).rows
  const copy = async () =>
    (
      await db.query(
        `select t.block_id, t.locale, t.content, t.status from block_translations t
           join blocks b on b.id = t.block_id where b.type = 'work_index' order by t.block_id, t.locale`,
      )
    ).rows
  const before = await lists()
  const words = await copy()
  const studies = before.find((row) => row.slug === 'home' && row.anchor_id === 'case-studies')

  await db.exec(file)
  const after = await lists()
  const cards = after.find((row) => row.id === studies?.id)

  check('there was a case-study list on the home page', Boolean(studies))
  check(
    "the home page's case studies draw cards, keeping their other settings",
    JSON.stringify(cards?.settings) === JSON.stringify({ ...studies?.settings, layout: 'cards' }),
    JSON.stringify(cards?.settings),
  )
  check('its version went up by one, so a stale editor gets a conflict', cards?.version === studies?.version + 1)
  check(
    "every other list, `/work`'s case studies among them, is left as it was",
    JSON.stringify(after.filter((row) => row.id !== studies?.id)) ===
      JSON.stringify(before.filter((row) => row.id !== studies?.id)),
  )
  check('no words change in any language', JSON.stringify(await copy()) === JSON.stringify(words))

  await db.exec(file)
  check('a second run changes nothing, the version included', JSON.stringify(await lists()) === JSON.stringify(after))

  await db.exec(`update blocks set anchor_id = 'away' where id = '${studies.id}'`)
  const away = await lists()
  let failed = null
  try {
    await db.exec(file)
  } catch (error) {
    failed = error
  }
  check(
    'a database whose home page has no case-study list is left as it was, without an error',
    failed === null && JSON.stringify(await lists()) === JSON.stringify(away),
    failed?.message,
  )
  await db.exec(`update blocks set anchor_id = 'case-studies' where id = '${studies.id}'`)
}

// ---------------------------------------------------------------------------
// 0053: the demos leave the home page
// ---------------------------------------------------------------------------
{
  // 0034's replay above rebuilt the home page with a case-study list, a demo list, the numbers
  // above the case studies and every role; it left English rows only, so a Russian row is added
  // here for the case studies, as production has one.
  const file = readFileSync(join(root, 'migrations', '0053_the_demos_leave_the_home_page.sql'), 'utf8')
  const blocks = async () =>
    (
      await db.query(
        `select p.slug, b.id, b.type, b.anchor_id, b.position, b.settings, b.version, b.deleted_at is not null as deleted
           from blocks b join pages p on p.id = b.page_id
          order by p.slug, b.position, b.id`,
      )
    ).rows
  const copy = async () =>
    (await db.query(`select block_id, locale, content, status from block_translations order by block_id, locale`)).rows
  // The business card's blocks, in order: the fixtures left a few others on the home page too.
  const CARD = new Set(['hero', 'work_index', 'impact_strip', 'experience', 'contact_cta'])
  const order = async () =>
    (
      await db.query(
        `select b.type, b.anchor_id from blocks b join pages p on p.id = b.page_id
          where p.slug = 'home' and b.deleted_at is null order by b.position`,
      )
    ).rows
      .filter((row) => CARD.has(row.type))
      .map((row) => (row.type === 'work_index' ? `${row.type}#${row.anchor_id}` : row.type))
  // jsonb keeps its keys in an order of its own, so objects are compared with their keys sorted.
  const canon = (value) =>
    JSON.stringify(value, (_key, inner) =>
      inner && typeof inner === 'object' && !Array.isArray(inner)
        ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
        : inner,
    )

  const homeRow = (rows, type, anchor) => rows.find((row) => row.slug === 'home' && row.type === type && (anchor === undefined || row.anchor_id === anchor))
  const start = await blocks()
  const studies = homeRow(start, 'work_index', 'case-studies')
  await db.query(
    `insert into block_translations (block_id, locale, content, status)
     select block_id, 'ru', content || '{"title": "Продукты, которые я сделал от начала до конца."}'::jsonb, 'ready'
       from block_translations where block_id = $1 and locale = 'en'
     on conflict (block_id, locale) do nothing`,
    [studies?.id],
  )
  const before = await blocks()
  const words = await copy()
  const orderBefore = await order()
  const demos = homeRow(before, 'work_index', 'demos')
  const strip = homeRow(before, 'impact_strip')
  const roles = homeRow(before, 'experience')

  await db.exec(file)
  const after = await blocks()
  const wordsAfter = await copy()
  const byId = (rows, id) => rows.find((row) => row.id === id)
  const touched = new Set([demos?.id, studies?.id, strip?.id, roles?.id])

  check('the home page had a demo list, a case-study list, the numbers and the roles', Boolean(demos && studies && strip && roles))
  check(
    'the home page held the numbers above the case studies, and the demos',
    orderBefore.join() === 'impact_strip,work_index#case-studies,work_index#demos,experience,contact_cta',
    orderBefore.join(),
  )
  check(
    "the home page's demo list is soft-deleted, a version up, its words kept",
    byId(after, demos?.id)?.deleted === true &&
      byId(after, demos?.id)?.version === demos?.version + 1 &&
      JSON.stringify(wordsAfter.filter((row) => row.block_id === demos?.id)) ===
        JSON.stringify(words.filter((row) => row.block_id === demos?.id)),
  )
  check(
    'the home page is the hero, the case studies, the numbers, the roles and contact',
    (await order()).join() === 'work_index#case-studies,impact_strip,experience,contact_cta',
    (await order()).join(),
  )
  const en = (rows) => rows.find((row) => row.block_id === studies?.id && row.locale === 'en')
  const ru = (rows) => rows.find((row) => row.block_id === studies?.id && row.locale === 'ru')
  check(
    'the case studies gain the line in English, with its link, and nothing else changes in their words',
    canon(en(wordsAfter)?.content) ===
      canon({ ...en(words)?.content, linkLabel: 'Four demos you can run in the browser', linkHref: '/work' }),
    JSON.stringify(en(wordsAfter)?.content),
  )
  check(
    'the Russian row gains the words alone, since the link is merged from English',
    canon(ru(wordsAfter)?.content) === canon({ ...ru(words)?.content, linkLabel: 'Четыре демо, которые работают прямо в браузере' }) &&
      ru(wordsAfter)?.status === ru(words)?.status,
    JSON.stringify(ru(wordsAfter)?.content),
  )
  check(
    'the case studies keep their settings and go a version up',
    JSON.stringify(byId(after, studies?.id)?.settings) === JSON.stringify(studies?.settings) &&
      byId(after, studies?.id)?.version === studies?.version + 1,
  )
  check(
    'the numbers go a version up, with nothing but their place changed',
    byId(after, strip?.id)?.version === strip?.version + 1 &&
      Number(byId(after, strip?.id)?.position) > Number(studies?.position) &&
      JSON.stringify(byId(after, strip?.id)?.settings) === JSON.stringify(strip?.settings),
  )
  check(
    "the home page's roles show three, keeping their other settings, a version up",
    canon(byId(after, roles?.id)?.settings) === canon({ ...roles?.settings, limit: 3 }) &&
      byId(after, roles?.id)?.version === roles?.version + 1,
    JSON.stringify(byId(after, roles?.id)?.settings),
  )
  const others = (rows) => rows.filter((row) => !touched.has(row.id))
  check(
    "every other block, `/work`'s two lists and `/about`'s roles among them, is left as it was",
    JSON.stringify(others(after)) === JSON.stringify(others(before)) &&
      after.some((row) => row.slug === 'work' && row.anchor_id === 'demos' && !row.deleted) &&
      after.some((row) => row.slug === 'work' && row.anchor_id === 'case-studies' && !row.deleted),
  )
  check(
    'no other words change in any language',
    JSON.stringify(wordsAfter.filter((row) => row.block_id !== studies?.id)) ===
      JSON.stringify(words.filter((row) => row.block_id !== studies?.id)),
  )

  await db.exec(file)
  check(
    'a second run changes nothing, the versions included',
    JSON.stringify(await blocks()) === JSON.stringify(after) && JSON.stringify(await copy()) === JSON.stringify(wordsAfter),
  )

  await db.query(
    `update block_translations set content = content || '{"linkLabel": "The demos"}'::jsonb where block_id = $1 and locale = 'en'`,
    [studies?.id],
  )
  const edited = await copy()
  await db.exec(file)
  check('words an editor wrote for the line since are kept', JSON.stringify(await copy()) === JSON.stringify(edited))

  await db.exec(`update pages set slug = 'home-away' where slug = 'home'`)
  const away = await blocks()
  let failed = null
  try {
    await db.exec(file)
  } catch (error) {
    failed = error
  }
  check(
    'a database with no home page is left as it was, without an error',
    failed === null && JSON.stringify(await blocks()) === JSON.stringify(away),
    failed?.message,
  )
  await db.exec(`update pages set slug = 'home' where slug = 'home-away'`)
}

// ---------------------------------------------------------------------------
// 0054: /work draws cards and tiles
// ---------------------------------------------------------------------------
{
  // 0053 above left the home page's case studies with a line to `/work` in English, and words of
  // the editor's own for it; the Russian row has no link of its own.
  const file = readFileSync(join(root, 'migrations', '0054_work_draws_cards_and_tiles.sql'), 'utf8')
  const blocks = async () =>
    (
      await db.query(
        `select p.slug, b.id, b.type, b.anchor_id, b.position, b.settings, b.version, b.deleted_at is not null as deleted
           from blocks b join pages p on p.id = b.page_id
          order by p.slug, b.position, b.id`,
      )
    ).rows
  const copy = async () =>
    (await db.query(`select block_id, locale, content, status from block_translations order by block_id, locale`)).rows
  const canon = (value) =>
    JSON.stringify(value, (_key, inner) =>
      inner && typeof inner === 'object' && !Array.isArray(inner)
        ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
        : inner,
    )
  const list = (rows, slug, anchor) =>
    rows.find((row) => row.slug === slug && row.type === 'work_index' && row.anchor_id === anchor && !row.deleted)
  const byId = (rows, id) => rows.find((row) => row.id === id)

  const before = await blocks()
  const words = await copy()
  const studies = list(before, 'work', 'case-studies')
  const demos = list(before, 'work', 'demos')
  const line = list(before, 'home', 'case-studies')
  const row = (rows, locale) => rows.find((item) => item.block_id === line?.id && item.locale === locale)

  check(
    "/work has its two lists, and the home page's case studies link to `/work`",
    Boolean(studies && demos && line) && row(words, 'en')?.content.linkHref === '/work',
    JSON.stringify(row(words, 'en')?.content),
  )

  await db.exec(file)
  const after = await blocks()
  const wordsAfter = await copy()

  check(
    "/work's case studies draw cards, keeping their other settings, a version up",
    canon(byId(after, studies?.id)?.settings) === canon({ ...studies?.settings, layout: 'cards' }) &&
      byId(after, studies?.id)?.version === studies?.version + 1,
    JSON.stringify(byId(after, studies?.id)?.settings),
  )
  check(
    "/work's demos draw tiles, keeping their other settings, a version up",
    canon(byId(after, demos?.id)?.settings) === canon({ ...demos?.settings, layout: 'tiles' }) &&
      byId(after, demos?.id)?.version === demos?.version + 1,
    JSON.stringify(byId(after, demos?.id)?.settings),
  )
  check(
    "the home page's line links to `/work#demos`, its words unchanged, a version up",
    canon(row(wordsAfter, 'en')?.content) === canon({ ...row(words, 'en')?.content, linkHref: '/work#demos' }) &&
      row(wordsAfter, 'en')?.status === row(words, 'en')?.status &&
      byId(after, line?.id)?.version === line?.version + 1 &&
      JSON.stringify(byId(after, line?.id)?.settings) === JSON.stringify(line?.settings),
    JSON.stringify(row(wordsAfter, 'en')?.content),
  )
  check(
    'the Russian row, which takes the link from English, is left as it was',
    JSON.stringify(row(wordsAfter, 'ru')) === JSON.stringify(row(words, 'ru')),
  )
  const touched = new Set([studies?.id, demos?.id, line?.id])
  check(
    'every other block, and every other word in any language, is left as it was',
    JSON.stringify(after.filter((item) => !touched.has(item.id))) === JSON.stringify(before.filter((item) => !touched.has(item.id))) &&
      JSON.stringify(wordsAfter.filter((item) => item.block_id !== line?.id)) ===
        JSON.stringify(words.filter((item) => item.block_id !== line?.id)),
  )

  await db.exec(file)
  check(
    'a second run changes nothing, the versions included',
    JSON.stringify(await blocks()) === JSON.stringify(after) && JSON.stringify(await copy()) === JSON.stringify(wordsAfter),
  )

  await db.query(
    `update block_translations set content = content || '{"linkHref": "/work"}'::jsonb where block_id = $1 and locale = 'en'`,
    [line?.id],
  )
  await db.query(
    `update block_translations set content = content || '{"linkHref": "/writing"}'::jsonb where block_id = $1 and locale = 'ru'`,
    [line?.id],
  )
  await db.exec(file)
  const relinked = await copy()
  check(
    'a line in any language that still says `/work` follows, and one pointed elsewhere is kept',
    row(relinked, 'en')?.content.linkHref === '/work#demos' && row(relinked, 'ru')?.content.linkHref === '/writing',
    JSON.stringify([row(relinked, 'en')?.content.linkHref, row(relinked, 'ru')?.content.linkHref]),
  )
  await db.query(`update block_translations set content = content - 'linkHref' where block_id = $1 and locale = 'ru'`, [line?.id])

  await db.exec(`update pages set slug = 'work-away' where slug = 'work'`)
  await db.exec(`update pages set slug = 'home-away' where slug = 'home'`)
  const away = await blocks()
  let failed = null
  try {
    await db.exec(file)
  } catch (error) {
    failed = error
  }
  check(
    'a database with no /work and no home page is left as it was, without an error',
    failed === null && JSON.stringify(await blocks()) === JSON.stringify(away),
    failed?.message,
  )
  await db.exec(`update pages set slug = 'work' where slug = 'work-away'`)
  await db.exec(`update pages set slug = 'home' where slug = 'home-away'`)
}

// ---------------------------------------------------------------------------
// 0055: the pages fill with sections
// ---------------------------------------------------------------------------
{
  // The migration set at the top already ran 0055 once, and the replays since have moved blocks
  // about, so the sections it adds are taken off again first: the run below then meets the pages
  // as production has them, without the new sections. The expectations come from its own plan.
  const file = readFileSync(join(root, 'migrations', '0055_the_pages_fill_with_sections.sql'), 'utf8')
  const plan = JSON.parse(file.slice(file.indexOf('$plan$') + '$plan$'.length, file.lastIndexOf('$plan$')))
  const blocks = async () =>
    (
      await db.query(
        `select p.slug, b.id, b.type, b.anchor_id, b.position, b.is_visible, b.settings, b.version, b.deleted_at is not null as deleted
           from blocks b join pages p on p.id = b.page_id
          order by p.slug, b.position, b.id`,
      )
    ).rows
  const copy = async () =>
    (await db.query(`select block_id, locale, content, status from block_translations order by block_id, locale`)).rows
  const canon = (value) =>
    JSON.stringify(value, (_key, inner) =>
      inner && typeof inner === 'object' && !Array.isArray(inner)
        ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1)))
        : inner,
    )
  // The block an entry names, by the migration's own rule: its type and anchor, or with no anchor
  // the first live block of its type.
  const named = (rows, slug, entry) =>
    rows.find(
      (row) =>
        row.slug === slug &&
        row.type === entry.type &&
        !row.deleted &&
        (entry.anchor ? row.anchor_id === entry.anchor : true),
    )
  const fresh = Object.entries(plan).flatMap(([slug, entries]) =>
    entries.filter((entry) => entry.en).map((entry) => ({ slug, entry })),
  )

  for (const { slug, entry } of fresh) {
    await db.query(
      `update blocks b set deleted_at = now() from pages p
        where p.id = b.page_id and p.slug = $1 and b.type = $2 and b.anchor_id = $3 and b.deleted_at is null`,
      [slug, entry.type, entry.anchor],
    )
  }
  const before = await blocks()
  const words = await copy()
  const kept = Object.entries(plan).flatMap(([slug, entries]) =>
    entries.flatMap((entry, index) => {
      const row = entry.en ? undefined : named(before, slug, entry)
      return row ? [{ row, place: index + 1 }] : []
    }),
  )

  check(
    'every page the plan fills exists here, and none holds a section it adds',
    Object.keys(plan).every((slug) => before.some((row) => row.slug === slug)) &&
      fresh.every(({ slug, entry }) => !named(before, slug, entry)),
    Object.keys(plan).filter((slug) => !before.some((row) => row.slug === slug)).join(', '),
  )

  await db.exec(file)
  const after = await blocks()
  const wordsAfter = await copy()
  const placed = fresh.map(({ slug, entry }) => ({ slug, entry, row: named(after, slug, entry) }))

  const wrong = placed.filter(({ entry, row }) => {
    const en = wordsAfter.find((item) => item.block_id === row?.id && item.locale === 'en')
    const ru = wordsAfter.find((item) => item.block_id === row?.id && item.locale === 'ru')
    return !(
      row &&
      row.is_visible &&
      row.version === 1 &&
      canon(row.settings) === canon(entry.settings) &&
      canon(en?.content) === canon(entry.en) &&
      canon(ru?.content) === canon(entry.ru) &&
      en?.status === 'ready' &&
      ru?.status === 'ready'
    )
  })
  check(
    `each of the ${fresh.length} sections is placed, shown, with the plan's settings and its words in both languages, ready`,
    wrong.length === 0,
    wrong.map(({ slug, entry }) => `${slug} ${entry.type}#${entry.anchor}`).join(', '),
  )

  const misplaced = Object.entries(plan).flatMap(([slug, entries]) =>
    entries.flatMap((entry, index) => {
      const row = named(after, slug, entry)
      return row && Number(row.position) !== (index + 1) * 1000 ? [`${slug} ${entry.type}@${row.position}`] : []
    }),
  )
  check('every block the plan names stands at 1000 times its place', misplaced.length === 0, misplaced.join(', '))

  const versions = kept.filter(({ row, place }) => {
    const now = after.find((item) => item.id === row.id)
    const moved = Number(row.position) !== place * 1000
    return now?.version !== row.version + (moved ? 1 : 0)
  })
  check(
    'a block that moves goes a version up, and one already in place keeps its version',
    kept.length > 0 && versions.length === 0,
    versions.map(({ row }) => `${row.slug} ${row.type}`).join(', '),
  )

  const added = new Set(placed.map(({ row }) => row?.id))
  const moved = new Set(kept.map(({ row }) => row.id))
  const strip = ({ position, version, ...rest }) => rest
  check(
    "the blocks already there keep their words and settings, and the blocks the plan doesn't name are left as they were",
    JSON.stringify(after.filter((row) => !added.has(row.id) && !moved.has(row.id))) ===
      JSON.stringify(before.filter((row) => !moved.has(row.id))) &&
      JSON.stringify(after.filter((row) => moved.has(row.id)).map(strip).sort((a, b) => (a.id < b.id ? -1 : 1))) ===
        JSON.stringify(before.filter((row) => moved.has(row.id)).map(strip).sort((a, b) => (a.id < b.id ? -1 : 1))) &&
      JSON.stringify(wordsAfter.filter((row) => !added.has(row.block_id))) === JSON.stringify(words),
  )

  await db.exec(file)
  check(
    'a second run changes nothing, the versions included',
    JSON.stringify(await blocks()) === JSON.stringify(after) && JSON.stringify(await copy()) === JSON.stringify(wordsAfter),
  )

  const edited = placed[0]?.row
  await db.query(
    `update block_translations set content = content || '{"label": "Edited"}'::jsonb where block_id = $1 and locale = 'en'`,
    [edited?.id],
  )
  const editedWords = await copy()
  await db.exec(file)
  check(
    "an editor's words in a placed section survive a later run",
    JSON.stringify(await copy()) === JSON.stringify(editedWords),
  )

  await db.exec(`update pages set slug = 'contact-away' where slug = 'contact'`)
  const away = await blocks()
  let failed = null
  try {
    await db.exec(file)
  } catch (error) {
    failed = error
  }
  check(
    'a database without one of the pages skips it, without an error',
    failed === null && JSON.stringify(await blocks()) === JSON.stringify(away),
    failed?.message,
  )
  await db.exec(`update pages set slug = 'contact' where slug = 'contact-away'`)
}

// ---------------------------------------------------------------------------
// 0056: a publication keeps its deploy hook's result
// ---------------------------------------------------------------------------
{
  const { rows: [{ unknown }] } = await db.query(
    `select count(*)::int as unknown from publications where deploy_hook is null`,
  )
  const { rows: [{ total }] } = await db.query(`select count(*)::int as total from publications`)
  check('a publication from before keeps no deploy hook result', unknown === total && total > 0, `${unknown} of ${total}`)

  const { rows: [row] } = await db.query(
    `insert into publications (payload, locales, checksum)
     values ('{"pages":[]}'::jsonb, array['en'], 'sha256:deploy-hook')
     returning version`,
  )
  const outcomes = []
  for (const outcome of ['triggered', 'failed', 'not_configured']) {
    const { rows: [updated] } = await db.query(
      `update publications set deploy_hook = $2 where version = $1 returning deploy_hook`,
      [row.version, outcome],
    )
    outcomes.push(updated.deploy_hook)
  }
  check(
    'a publication records whether its deploy hook was triggered, failed or not configured',
    outcomes.join(',') === 'triggered,failed,not_configured',
    outcomes.join(','),
  )
  await expectError(
    'a deploy hook result is one of the three',
    () => db.query(`update publications set deploy_hook = 'maybe' where version = $1`, [row.version]),
    /check constraint/,
  )
}

// ---------------------------------------------------------------------------
// 0057: the library describes its files
// ---------------------------------------------------------------------------
{
  // The backfill reads rows written before it, so it runs on a database that
  // stops at 0056, holds a file uploaded and one imported the old way, then
  // takes 0057.
  const before = new PGlite()
  const upTo = files.filter((file) => file < '0057')
  for (const file of upTo) await before.exec(readFileSync(join(root, 'migrations', file), 'utf8'))
  await before.query(
    `insert into media (storage_key, url, mime, alt) values
       ('uploaded.png', 'https://blob.example/uploaded.png', 'image/png', '{"en": "bento filtergraph"}'),
       ('imported.jpg', 'https://blob.example/imported.jpg', 'image/jpeg', '{"en": "my photo", "source": "/assets/img/my-photo.jpg"}')`,
  )
  await before.exec(readFileSync(join(root, 'migrations', '0057_the_library_describes_its_files.sql'), 'utf8'))
  const { rows } = await before.query(`select storage_key, name, source, alt, caption, tags from media order by storage_key`)
  const [imported, uploaded] = rows
  check(
    "a file's old alt, which was its file name, becomes its name",
    uploaded?.name === 'bento filtergraph' && imported?.name === 'my photo',
    JSON.stringify(rows.map((row) => row.name)),
  )
  check(
    'an imported file keeps the path it came from as its source',
    imported?.source === '/assets/img/my-photo.jpg' && uploaded?.source === '',
    JSON.stringify(rows.map((row) => row.source)),
  )
  check(
    'every alt is cleared, so nothing pretends a file name describes a picture',
    rows.every((row) => JSON.stringify(row.alt) === '{}' && JSON.stringify(row.caption) === '{}' && row.tags.length === 0),
    JSON.stringify(rows.map((row) => row.alt)),
  )
  await before.close()

  const { rows: [image] } = await db.query(
    `insert into media (storage_key, url, mime, name, tags, focal_x, focal_y)
     values ('focal.png', 'https://blob.example/focal.png', 'image/png', 'A photo', array['portrait', 'about'], 0.3, 0.25)
     returning id, tags, focal_x, focal_y`,
  )
  check(
    'a file keeps its tags and its focal point',
    image.tags.join(',') === 'portrait,about' && Math.abs(image.focal_x - 0.3) < 1e-6 && Math.abs(image.focal_y - 0.25) < 1e-6,
    JSON.stringify(image),
  )
  await expectError(
    'a focal point is both coordinates or neither',
    () => db.query(`update media set focal_x = 0.5, focal_y = null where id = $1`, [image.id]),
    /check constraint/,
  )
  await expectError(
    'a focal point lies inside the picture',
    () => db.query(`update media set focal_x = 1.2, focal_y = 0.5 where id = $1`, [image.id]),
    /check constraint/,
  )
  await expectError(
    'a file holds at most twenty tags',
    () => db.query(`update media set tags = array(select 't' || g from generate_series(1, 21) g) where id = $1`, [image.id]),
    /check constraint/,
  )

  const { rows: [video] } = await db.query(
    `insert into media (storage_key, url, mime, poster_id)
     values ('clip.mp4', 'https://blob.example/clip.mp4', 'video/mp4', $1)
     returning id, poster_id`,
    [image.id],
  )
  check('a video can name its poster in the library', video.poster_id === image.id)
  await expectError(
    'a file is not its own poster',
    () => db.query(`update media set poster_id = id where id = $1`, [video.id]),
    /check constraint/,
  )
  await db.query(`delete from media where id = $1`, [image.id])
  const { rows: [orphan] } = await db.query(`select poster_id from media where id = $1`, [video.id])
  check('a poster removed for good leaves its video without one', orphan.poster_id === null)
  await db.query(`delete from media where id = $1`, [video.id])
}

// ---------------------------------------------------------------------------
// 0058: versions, page publishes and scheduled publishes
// ---------------------------------------------------------------------------
{
  const { rows: [post] } = await db.query(
    `insert into posts (slug) values ('revisions-for-posts') returning id`,
  )
  const { rows: [revision] } = await db.query(
    `insert into revisions (entity_type, entity_id, locale, data)
     values ('post', $1, 'en', '{"title":"Before"}') returning entity_type`,
    [post.id],
  )
  check('a post keeps revisions', revision.entity_type === 'post')
  await expectError(
    'a revision still names one of the kinds the admin saves',
    () => db.query(`insert into revisions (entity_type, data) values ('media', '{}')`),
    /check constraint/,
  )
  await db.query(`delete from revisions where entity_id = $1`, [post.id])
  await db.query(`delete from posts where id = $1`, [post.id])

  const { rows: [{ unscoped }] } = await db.query(
    `select count(*)::int as unscoped from publications where scope is null`,
  )
  const { rows: [{ total }] } = await db.query(`select count(*)::int as total from publications`)
  check('every publication from before was a publish of the whole site', unscoped === total, `${unscoped} of ${total}`)
  const { rows: [scoped] } = await db.query(
    `insert into publications (payload, locales, checksum, scope)
     values ('{"pages":[]}'::jsonb, array['en'], 'sha256:one-page', '{"pages":["work"],"posts":[]}')
     returning version, scope`,
  )
  check('a publication says which pages it took', scoped.scope.pages.join(',') === 'work')
  await expectError(
    'a publication scope is an object',
    () => db.query(`update publications set scope = '["work"]' where version = $1`, [scoped.version]),
    /check constraint/,
  )

  const { rows: [pending] } = await db.query(
    `insert into publish_schedules (run_at, page_ids, note)
     values (now() + interval '1 hour', array[gen_random_uuid()], 'Friday morning')
     returning id, status, updated_at`,
  )
  check('a schedule starts pending', pending.status === 'pending')
  const { rows: [due] } = await db.query(
    `select count(*)::int as n from publish_schedules where status = 'pending' and run_at <= now() + interval '2 hours'`,
  )
  check('a pending schedule is found by its time', due.n === 1)
  await db.query(`update publish_schedules set status = 'done', version = $2, ran_at = now() where id = $1`, [
    pending.id,
    scoped.version,
  ])
  await db.query(`delete from publications where version = $1`, [scoped.version])
  const { rows: [kept] } = await db.query(`select status, version from publish_schedules where id = $1`, [pending.id])
  check('a schedule outlives the publication it cut', kept.status === 'done' && kept.version === null)
  await expectError(
    'a schedule status is one of five',
    () => db.query(`update publish_schedules set status = 'maybe' where id = $1`, [pending.id]),
    /check constraint/,
  )
  await expectError(
    'a schedule of pages names at least one',
    () => db.query(`insert into publish_schedules (run_at, page_ids) values (now(), '{}')`),
    /check constraint/,
  )
  await db.query(`delete from publish_schedules where id = $1`, [pending.id])
}

// ---------------------------------------------------------------------------
// 0059: account security and the audit log
// ---------------------------------------------------------------------------
{
  const { rows: [user] } = await db.query(
    `insert into admin_users (email, password_hash) values ('two-factor@schema.test', 'x') returning id, totp_enabled_at`,
  )
  check('two-factor starts off', user.totp_enabled_at === null)
  await expectError(
    'two-factor is never on without a secret',
    () => db.query(`update admin_users set totp_enabled_at = now() where id = $1`, [user.id]),
    /check constraint/,
  )
  await db.query(`update admin_users set totp_secret = 'v1:sealed', totp_enabled_at = now(), totp_last_step = 58000000 where id = $1`, [user.id])

  await db.query(
    `insert into recovery_codes (user_id, code_hash) values ($1, 'hash-one'), ($1, 'hash-two')`,
    [user.id],
  )
  await expectError(
    'a recovery code hash is unique',
    () => db.query(`insert into recovery_codes (user_id, code_hash) values ($1, 'hash-one')`, [user.id]),
    /unique|duplicate/,
  )
  await db.query(`update recovery_codes set used_at = now() where code_hash = 'hash-one'`)
  const { rows: [{ unused }] } = await db.query(
    `select count(*)::int as unused from recovery_codes where user_id = $1 and used_at is null`,
    [user.id],
  )
  check('a spent recovery code no longer counts', unused === 1)

  await db.query(
    `insert into login_challenges (token_hash, user_id, ip, expires_at) values ('challenge', $1, '203.0.113.9', now() + interval '5 minutes')`,
    [user.id],
  )
  await expectError(
    'a challenge never counts below zero attempts',
    () => db.query(`update login_challenges set attempts = -1 where token_hash = 'challenge'`),
    /check constraint/,
  )

  const { rows: [session] } = await db.query(
    `insert into sessions (user_id, token_hash, expires_at, location) values ($1, 'sha256:b4', now() + interval '30 days', 'Yerevan, AM')
     returning id, writes, write_window_start, location`,
    [user.id],
  )
  check('a session starts with no writes counted', session.writes === 0 && session.write_window_start === null)
  check('a session keeps where it signed in from', session.location === 'Yerevan, AM')
  await expectError(
    'a session never counts below zero writes',
    () => db.query(`update sessions set writes = -1 where id = $1`, [session.id]),
    /check constraint/,
  )

  await db.query(`delete from admin_users where id = $1`, [user.id])
  const { rows: [{ left }] } = await db.query(
    `select (select count(*) from recovery_codes where code_hash in ('hash-one', 'hash-two'))
          + (select count(*) from login_challenges where token_hash = 'challenge') as left`,
  )
  check('codes and challenges go with their account', Number(left) === 0)

  const { rows: [index] } = await db.query(
    `select indexdef from pg_indexes where tablename = 'audit_log' and indexname = 'audit_log_entity_idx'`,
  )
  check('the audit log has an index for one item’s history', /\(entity_type, entity_id, created_at DESC\)/.test(index?.indexdef ?? ''), index?.indexdef)
}

// ---------------------------------------------------------------------------
// 0060: a preview key can belong to one page
// ---------------------------------------------------------------------------
{
  const { rows: [whole] } = await db.query(
    `insert into preview_tokens (token_hash, expires_at) values ('a4-whole', now() + interval '30 minutes') returning scope`,
  )
  check('a key from the Preview button has no scope', whole.scope === null)
  const { rows: [scoped] } = await db.query(
    `insert into preview_tokens (token_hash, expires_at, scope) values ('a4-post', now() + interval '10 minutes', 'writing/first-post') returning scope`,
  )
  check('a panel key names the page it shows', scoped.scope === 'writing/first-post')
  await expectError(
    'a scope is a page address, nothing else',
    () => db.query(`insert into preview_tokens (token_hash, expires_at, scope) values ('a4-bad', now(), '/Home?x=1')`),
    /check constraint/,
  )
  await db.query(`delete from preview_tokens where token_hash in ('a4-whole', 'a4-post')`)
}

// ---------------------------------------------------------------------------
// 0061: the Yerkir case and the screens
// ---------------------------------------------------------------------------
{
  // The pages as version 47 has them, set up here rather than taken from the replays above.
  const file = readFileSync(join(root, 'migrations', '0061_the_yerkir_case_and_the_screens.sql'), 'utf8')
  const pageId = async (slug) =>
    (
      await db.query(
        `insert into pages (slug, status) values ($1, 'published')
         on conflict (slug) do update set status = 'published' returning id`,
        [slug],
      )
    ).rows[0].id
  const putBlock = async (slug, type, anchor, en, ru) => {
    const page = await pageId(slug)
    await db.query(
      `update blocks set deleted_at = now()
        where page_id = $1 and type = $2 and anchor_id is not distinct from $3 and deleted_at is null`,
      [page, type, anchor],
    )
    const {
      rows: [block],
    } = await db.query(
      `insert into blocks (page_id, type, position, anchor_id) values ($1, $2, 500, $3) returning id`,
      [page, type, anchor],
    )
    await db.query(
      `insert into block_translations (block_id, locale, content, status)
       values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, 'ready')`,
      [block.id, JSON.stringify(en), JSON.stringify(ru)],
    )
    return block.id
  }
  const still = (image) => ({ image, video: '', alt: 'A screen', caption: '', portrait: false, autoplay: false })

  // A site with content has a hero; the tests above may have taken theirs off.
  const { rows: heroes } = await db.query(`select 1 from blocks where type = 'hero' and deleted_at is null`)
  if (heroes.length === 0) await putBlock('home', 'hero', 'hero', { subtitle: 'Engineer' }, {})
  await db.query(`delete from pages where slug = 'work/yerkir'`)
  await db.query(`update entries set deleted_at = now() where collection = 'experience' and slug = 'yerkir' and deleted_at is null`)
  const lists = {
    home: await putBlock(
      'home',
      'work_index',
      'case-studies',
      { title: 'Products I built, end to end.', items: [{ page: 'work/proof' }, { page: 'work/nova-prism' }, { page: 'work/norav' }] },
      { title: 'Продукты, которые я сделал от начала до конца.' },
    ),
    work: await putBlock(
      'work',
      'work_index',
      'case-studies',
      { title: 'Products I built, end to end.', items: [{ page: 'work/proof' }, { page: 'work/nova-prism' }, { page: 'work/norav' }] },
      { title: 'Продукты, которые я сделал от начала до конца.' },
    ),
  }
  const intro = await putBlock(
    'work',
    'projects_intro',
    'work-intro',
    { title: 'Three products, four demos.', body: 'Old.' },
    { title: 'Три продукта, четыре демо.', body: 'Старое.' },
  )
  const gallery = await putBlock(
    'work',
    'gallery',
    'screens',
    { title: 'Screens.', images: [1, 2, 3, 4].map((n) => ({ ...still(`/${n}.webp`), href: '/work/nova-prism' })) },
    { title: 'Экраны.', images: [1, 2, 3, 4].map(() => ({ alt: 'Экран', caption: '' })) },
  )
  const norav = await putBlock(
    'work/norav',
    'case_study',
    null,
    {
      title: 'norav.dev',
      figures: [still('/assets/case-studies/norav/validation-v1.webp')],
      links: [{ href: '/writing/baked-content', label: 'Writing' }],
    },
    { figures: [{ alt: 'Экран', caption: '' }], links: [{ label: 'Заметка' }] },
  )
  const nova = await putBlock(
    'work/nova-prism',
    'case_study',
    null,
    { title: 'Nova Prism', figures: ['landing-v1', 'trading-v1', 'positions-poster-v1'].map((name) => still(`/assets/case-studies/nova-prism/${name}.webp`)) },
    { figures: [1, 2, 3].map(() => ({ alt: 'Экран', caption: '' })) },
  )
  const faq = await putBlock(
    'about',
    'kit_faq',
    'questions',
    {
      items: [
        { q: 'One', a: 'One.' },
        { q: 'Two', a: 'Two.' },
        { q: 'How much backend do you do?', a: 'Enough to own it. At Proof App I designed the Postgres backend.' },
      ],
    },
    {
      items: [
        { q: 'Один', a: 'Один.' },
        { q: 'Два', a: 'Два.' },
        { q: 'Сколько бэкенда вы делаете?', a: 'Достаточно, чтобы за него отвечать. В Proof App я спроектировал бэкенд.' },
      ],
    },
  )
  await db.query(
    `insert into settings (key, value) values ('profile', $1::jsonb)
     on conflict (key) do update set value = settings.value || excluded.value`,
    [
      JSON.stringify({
        roles: [
          { role: 'Frontend Engineer', company: 'Fendr (via TIRSoft LLC)', dates: 'Sep 2026 – Present', type: 'Yerevan', highlights: [] },
          { role: 'Founder & Fullstack Engineer', company: 'Proof App', dates: 'Nov 2025 – Jun 2026', type: 'Remote', highlights: [] },
        ],
        skills: [
          { group: 'Frontend', items: 'React' },
          {
            group: 'Backend and data',
            items:
              'Node.js, NestJS, Fastify, Hono, REST, GraphQL, OpenAPI, WebSockets, SSE, PostgreSQL, Drizzle, Supabase (Edge Functions, RLS, pgmq), Better Auth, Inngest',
          },
          { group: 'Infrastructure and testing', items: 'Docker, Vercel, Cloudflare Workers, GitHub Actions, Turborepo, Vitest, Playwright, MSW' },
          { group: 'AI', items: 'Gemini API' },
        ],
      }),
    ],
  )

  const state = async () => ({
    blocks: (
      await db.query(
        `select b.id, b.version, b.position, t.locale, t.content from blocks b
           join block_translations t on t.block_id = b.id where b.deleted_at is null order by b.id, t.locale`,
      )
    ).rows,
    entries: (
      await db.query(
        `select e.id, e.position, e.data, t.locale, t.data as copy from entries e
           join entry_translations t on t.entry_id = e.id where e.deleted_at is null order by e.id, t.locale`,
      )
    ).rows,
    profile: (await db.query(`select value from settings where key = 'profile'`)).rows[0].value,
    pages: (await db.query(`select slug, status, seo from pages order by slug`)).rows,
  })
  const before = await state()
  await db.exec(file)
  const after = await state()
  const words = (id, locale) => after.blocks.find((row) => row.id === id && row.locale === locale)?.content
  const version = (rows, id) => rows.find((row) => row.id === id)?.version

  const { rows: yerkir } = await db.query(
    `select b.type, b.anchor_id, b.position, b.settings, en.content as en, ru.content as ru
       from blocks b join pages p on p.id = b.page_id
       join block_translations en on en.block_id = b.id and en.locale = 'en'
       join block_translations ru on ru.block_id = b.id and ru.locale = 'ru'
      where p.slug = 'work/yerkir' and p.status = 'published' and b.deleted_at is null
      order by b.position`,
  )
  check(
    '/work/yerkir is published with its case study, its release steps and the ask, in both languages',
    yerkir.map((row) => `${row.type}#${row.anchor_id ?? ''}@${row.position}`).join(' ') ===
      'case_study#@1000 process#release@2000 cta_banner#yerkir-cta@3000',
    yerkir.map((row) => row.type).join(', '),
  )
  const story = yerkir[0]
  check(
    'its screens come in desktop and phone pairs, each with Russian words at the same place',
    story?.en.figures.length === 6 &&
      story.en.figures.every((figure, index) => figure.portrait === (index % 2 === 1)) &&
      story.ru.figures.length === 6 &&
      story.ru.figures.every((figure) => figure.alt && !('image' in figure)),
  )
  check(
    'the Russian rows hold only what a translator owns',
    yerkir.every((row) => !('techStack' in row.ru) && !(row.ru.metrics ?? []).some((metric) => 'value' in metric) && !(row.ru.links ?? []).some((link) => 'href' in link)),
  )
  const seo = after.pages.find((row) => row.slug === 'work/yerkir')?.seo
  check('the page has a title and a description in both languages', Boolean(seo?.en?.title && seo?.en?.description && seo?.ru?.title && seo?.ru?.description))

  check(
    'both case-study lists start with Yerkir, and norav.dev shows its editor',
    Object.values(lists).every((id) => {
      const items = words(id, 'en').items
      return (
        items[0].page === 'work/yerkir' &&
        items.length === 4 &&
        items.find((item) => item.page === 'work/norav').image === '/assets/case-studies/norav/editor-desktop-v1.webp'
      )
    }) && Object.values(lists).every((id) => version(after.blocks, id) > version(before.blocks, id)),
  )
  check(
    "/work's intro counts four products, in both languages",
    words(intro, 'en').title === 'Four products, four demos.' && words(intro, 'ru').title === 'Четыре продукта, четыре демо.',
  )
  check(
    "/work's gallery gains two Yerkir screens, and the Russian list still lines up",
    words(gallery, 'en').images.length === 6 &&
      words(gallery, 'ru').images.length === 6 &&
      words(gallery, 'en').images.slice(4).every((image) => image.href === '/work/yerkir'),
  )
  check(
    'norav.dev and Nova Prism show desktop and phone pairs, with Russian words for each',
    words(norav, 'en').figures.length === 6 &&
      words(norav, 'ru').figures.length === 6 &&
      words(norav, 'en').links.some((link) => link.href === 'https://github.com/Noro97/norav') &&
      words(norav, 'ru').links.length === words(norav, 'en').links.length &&
      words(nova, 'en').figures.length === 8 &&
      words(nova, 'ru').figures.length === 8 &&
      words(nova, 'en').figures[1].portrait === true,
  )
  check(
    'the backend answer names Yerkir in both languages',
    /Yerkir/.test(words(faq, 'en').items[2].a) && /Yerkir/.test(words(faq, 'ru').items[2].a) && words(faq, 'en').items[0].a === 'One.',
  )

  const role = after.entries.filter((row) => row.data.start === '2024-12' && row.copy.company === 'Yerkir Real Estate')
  check(
    'the Yerkir role is second in the experience list, in both languages',
    role.length === 2 && Number(role[0].position) === 500 && role.some((row) => row.locale === 'ru' && row.copy.period === 'дек 2024 — сейчас'),
  )
  check(
    "the profile's roles put Yerkir second, and its skills grow",
    after.profile.roles[1]?.company === 'Yerkir Real Estate' &&
      after.profile.roles.length === before.profile.roles.length + 1 &&
      after.profile.skills.some((skill) => skill.group === 'Infrastructure, DevOps and testing' && skill.items.includes('nginx')) &&
      after.profile.skills.some((skill) => skill.group === 'Backend and data' && skill.items.includes('Django REST Framework')),
  )

  await db.exec(file)
  const again = await state()
  check('a second run changes nothing', JSON.stringify(again) === JSON.stringify(after))
}

// ---------------------------------------------------------------------------
// 0062: a translation remembers what it was reviewed against
// ---------------------------------------------------------------------------
{
  // Every migration ran before these rows existed, so the backfill runs again over them.
  const file = readFileSync(join(root, 'migrations', '0062_translations_remember_what_they_were_reviewed_against.sql'), 'utf8')
  const backfill = file.slice(file.indexOf('-- A translation marked ready'))
  const {
    rows: [reviewPage],
  } = await db.query(
    `insert into pages (slug, status, seo)
     values ('a5-reviews', 'published', '{"en":{"title":"Work"},"ru":{"title":"Работа"}}'::jsonb)
     returning id, updated_at`,
  )
  const section = async (ruStatus) => {
    const {
      rows: [row],
    } = await db.query(
      `insert into blocks (page_id, type, position) values ($1, 'hero', $2) returning id`,
      [reviewPage.id, ruStatus === 'ready' ? 1000 : 2000],
    )
    await db.query(
      `insert into block_translations (block_id, locale, content, status)
       values ($1, 'en', '{"title":"Hello"}', 'ready'), ($1, 'ru', '{"title":"Привет"}', $2)`,
      [row.id, ruStatus],
    )
    return row.id
  }
  const ready = await section('ready')
  const stale = await section('stale')
  const {
    rows: [post],
  } = await db.query(`insert into posts (slug) values ('a5-post') returning id`)
  await db.query(
    `insert into post_translations (post_id, locale, title, body_html)
     values ($1, 'en', 'A post', '<p>Body</p>'), ($1, 'ru', 'Пост', '<p>Текст</p>')`,
    [post.id],
  )

  await db.exec(backfill)
  const reviews = async () =>
    (await db.query(`select unit_type, unit_id, locale, status, source, reviewed_at from translation_reviews`)).rows
  const after = await reviews()
  const find = (type, id) => after.find((row) => row.unit_type === type && row.unit_id === String(id))

  check(
    'a ready section is taken as reviewed against the English beside it',
    find('block', ready)?.source?.title === 'Hello' && find('block', ready).status === null && find('block', ready).reviewed_at === null,
  )
  check('a stale section has no review to compare against', find('block', stale) === undefined)
  check(
    "a post's Russian is ready against its English copy",
    find('post', post.id)?.status === 'ready' && find('post', post.id).source.title === 'A post' && find('post', post.id).source.bodyHtml === '<p>Body</p>',
  )
  check(
    "a page's Russian search listing is ready against the English listing",
    find('seo', reviewPage.id)?.status === 'ready' && find('seo', reviewPage.id).source.title === 'Work',
  )
  const {
    rows: [pageAfter],
  } = await db.query(`select updated_at from pages where id = $1`, [reviewPage.id])
  check(
    'filling it in moves no page, so nothing reads as edited since the publish',
    String(pageAfter.updated_at) === String(reviewPage.updated_at),
  )

  await db.exec(backfill)
  check('a second run changes nothing', JSON.stringify(await reviews()) === JSON.stringify(after))

  await expectError(
    'a section keeps its status on its translation, not here',
    () => db.query(`insert into translation_reviews (unit_type, unit_id, locale, status) values ('block', 'x', 'ru', 'ready')`),
    /translation_reviews_status_where_none_is_kept/,
  )
  await expectError(
    'a post, a listing or a setting has its status here',
    () => db.query(`insert into translation_reviews (unit_type, unit_id, locale) values ('setting', 'profile', 'ru')`),
    /translation_reviews_status_where_none_is_kept/,
  )

  await db.query(`insert into settings (key, value) values ('a5-setting', '{"name":"Norayr"}') on conflict do nothing`)
  await db.query(`insert into setting_translations (key, locale, value) values ('a5-setting', 'ru', '{"name":"Норайр"}')`)
  const {
    rows: [first],
  } = await db.query(`select updated_at::text as version from setting_translations where key = 'a5-setting'`)
  // PGlite's clock can read the same instant for two writes a millisecond apart; a person's two saves never are.
  await new Promise((resolve) => setTimeout(resolve, 5))
  await db.query(`update setting_translations set value = '{"name":"Норайр А."}' where key = 'a5-setting'`)
  const {
    rows: [second],
  } = await db.query(`select updated_at::text as version from setting_translations where key = 'a5-setting'`)
  check("a setting's translation moves its own version on every write", first.version !== second.version)
  await expectError(
    'a setting translates only a setting that exists',
    () => db.query(`insert into setting_translations (key, locale, value) values ('a5-nothing', 'ru', '{}')`),
    /foreign key/,
  )
  await db.query(`delete from settings where key = 'a5-setting'`)
  const {
    rows: [{ left }],
  } = await db.query(`select count(*)::int as left from setting_translations where key = 'a5-setting'`)
  check("a setting's translations go with it", left === 0)

  await db.query(`delete from translation_reviews where unit_id in ($1, $2, $3, $4)`, [ready, stale, post.id, reviewPage.id])
  await db.query(`delete from posts where id = $1`, [post.id])
  await db.query(`delete from pages where id = $1`, [reviewPage.id])
}

// ---------------------------------------------------------------------------
// 0063: how a page is found, shared and reached
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0063_pages_are_found_shared_and_redirected.sql'), 'utf8')
  const placements = file.slice(file.indexOf('-- Each menu item gets the placement it already had'))

  const {
    rows: [page],
  } = await db.query(`insert into pages (slug, status) values ('a6-page', 'published') returning *`)
  check(
    'a page starts live, with no canonical, listed and in the sitemap',
    page.deleted_at === null && page.canonical === '' && page.noindex === false && page.in_sitemap === true,
  )
  await expectError(
    'a canonical is at most 300 characters',
    () => db.query(`update pages set canonical = $1 where id = $2`, [`/${'a'.repeat(300)}`, page.id]),
    /pages_canonical_check/,
  )
  await db.query(`update pages set deleted_at = now() where id = $1`, [page.id])
  await expectError(
    'a trashed page keeps its address: no second page takes it',
    () => db.query(`insert into pages (slug) values ('a6-page')`),
    /pages_slug_key/,
  )
  const {
    rows: [{ trashed }],
  } = await db.query(`select count(*)::int as trashed from pages where deleted_at is not null and slug = 'a6-page'`)
  check('a trashed page is still a row, so it can come back', trashed === 1)

  await db.query(`insert into redirects (from_path, to_path) values ('/a6-old', '/a6-page')`)
  const {
    rows: [redirect],
  } = await db.query(`select * from redirects where from_path = '/a6-old'`)
  check('a redirect is permanent unless it says otherwise, with an empty note', redirect.permanent === true && redirect.note === '')
  await expectError(
    'two redirects can’t start at one address',
    () => db.query(`insert into redirects (from_path, to_path) values ('/a6-old', '/elsewhere')`),
    /redirects_from_path_key/,
  )
  await expectError(
    'a redirect starts at a site path',
    () => db.query(`insert into redirects (from_path, to_path) values ('a6-relative', '/x')`),
    /redirects_from_path_check/,
  )
  await expectError(
    'not at an address that names another host',
    () => db.query(`insert into redirects (from_path, to_path) values ('//evil.example', '/x')`),
    /redirects_from_path_check/,
  )
  await expectError(
    'a redirect goes somewhere',
    () => db.query(`insert into redirects (from_path, to_path) values ('/a6-nowhere', '')`),
    /redirects_to_path_check/,
  )
  const {
    rows: [before],
  } = await db.query(`select updated_at::text as at from redirects where id = $1`, [redirect.id])
  await new Promise((resolve) => setTimeout(resolve, 5))
  await db.query(`update redirects set permanent = false where id = $1`, [redirect.id])
  const {
    rows: [edited],
  } = await db.query(`select updated_at::text as at from redirects where id = $1`, [redirect.id])
  check('editing a redirect moves its updated_at', edited.at !== before.at)

  const item = async (slug, data) =>
    (
      await db.query(
        `insert into entries (collection, slug, position, data) values ('navigation', $1, 900, $2::jsonb) returning id`,
        [slug, JSON.stringify(data)],
      )
    ).rows[0].id
  const footer = await item('a6-footer', { page: 'writing', external: '', footerOnly: true })
  const both = await item('a6-both', { page: 'work', external: '' })
  const placed = await item('a6-placed', { page: 'about', external: '', placement: 'header' })
  await db.exec(placements)
  const dataOf = async (id) => (await db.query(`select data from entries where id = $1`, [id])).rows[0].data
  const footerData = await dataOf(footer)
  check(
    'a footer-only item is placed in the footer, and keeps footerOnly for the code before A6',
    footerData.placement === 'footer' && footerData.footerOnly === true,
  )
  check('an item with no footerOnly is placed in both', (await dataOf(both)).placement === 'both')
  check('an item that has a placement keeps it', (await dataOf(placed)).placement === 'header')
  const {
    rows: [{ unplaced }],
  } = await db.query(
    `select count(*)::int as unplaced from entries where collection = 'navigation' and not (data ? 'placement')`,
  )
  check('afterwards every menu item has a placement', unplaced === 0)

  await db.query(`delete from entries where id in ($1, $2, $3)`, [footer, both, placed])
  await db.query(`delete from redirects where id = $1`, [redirect.id])
  await db.query(`delete from pages where id = $1`, [page.id])
}

// ---------------------------------------------------------------------------
// 0064: the axiom card says what to try
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0064_the_axiom_card_says_what_to_try.sql'), 'utf8')
  const oldLine = 'An infrastructure dashboard: a 3D network of nodes, a plan view, and synthetic telemetry with alarms.'
  const newLine =
    'A dashboard of 3,000 nodes fed about 250 changes every 16 ms, drawn on the GPU. Render them as DOM for five seconds and compare the frame time your browser measures.'
  const ruLine = 'Дашборд инфраструктуры: 3D-сеть узлов, вид сверху и синтетическая телеметрия с тревогами.'

  // The row as version 48 has it, in place of whatever the replays above left.
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now()
      where collection = 'lab' and slug = 'axiom' and deleted_at is null returning id`,
  )
  const axiom = async (en) => {
    const {
      rows: [row],
    } = await db.query(
      `insert into entries (collection, slug, position, data) values ('lab', 'axiom', 3000, '{"href":"/lab/#axiom"}'::jsonb)
       returning id`,
    )
    await db.query(
      `insert into entry_translations (entry_id, locale, data, status)
       values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, 'ready')`,
      [row.id, JSON.stringify({ title: 'AXIOM//GRID', line: en }), JSON.stringify({ title: 'AXIOM//GRID', line: ruLine })],
    )
    return row.id
  }
  const stateOf = async (id) => {
    const { rows } = await db.query(
      `select e.version, t.locale, t.data, t.status
         from entries e join entry_translations t on t.entry_id = e.id
        where e.id = $1`,
      [id],
    )
    const by = Object.fromEntries(rows.map((row) => [row.locale, row]))
    return { version: rows[0].version, en: by.en, ru: by.ru }
  }

  const row = await axiom(oldLine)
  await db.exec(file)
  const after = await stateOf(row)
  check('the axiom card has the line the owner approved', after.en.data.line === newLine && after.en.data.title === 'AXIOM//GRID')
  check('Russian keeps its words and is behind English', after.ru.data.line === ruLine && after.ru.status === 'stale')
  check("the row's version goes up by one", after.version === 2)

  await db.exec(file)
  const again = await stateOf(row)
  check('a second run changes nothing', again.version === 2 && again.en.data.line === newLine)

  await db.query(`update entries set deleted_at = now() where id = $1`, [row])
  const edited = await axiom('A line someone wrote since.')
  await db.exec(file)
  const keptEdit = await stateOf(edited)
  check(
    'a line edited since is kept, and Russian stays as it was',
    keptEdit.en.data.line === 'A line someone wrote since.' && keptEdit.ru.status === 'ready' && keptEdit.version === 1,
  )

  await db.query(`delete from entries where id in ($1, $2)`, [row, edited])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = $1`, [kept[0].id])
}

// ---------------------------------------------------------------------------
// 0065: the Lab cards match the Lab's catalog
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0065_the_lab_cards_match_the_lab_catalog.sql'), 'utf8')
  // The rows as version 49 has them, in place of whatever the replays above left.
  const was = {
    thermal: ['Aeris Thermal Zero', "A city's heat and airflow, simulated in the browser, with the city generated in a Web Worker."],
    globe: ['Logistics 3D Globe', 'A globe drawn from coastline data, with flight arcs between hubs and labels laid over it.'],
    camera: ['Optic Lab', 'A camera on a workbench: focal length, aperture and focus drive a thin-lens model and a live depth of field.'],
    avatar: ['Holographic Avatar', 'A cloud of GPU particles that changes shape with sound, analysed live with Web Audio.'],
    legal: ['Adaptive AI Legal OS', 'An interface study for a contract-review workspace, with a live hex data stream and a layout that packs itself.'],
    'tactile-glitch': ['Tactile Type · Glitch', "Inflated 3D letters that react to the pointer, over a glitch field, for an imaginary studio's home page."],
  }
  const { rows: existing } = await db.query(`select id from entries where collection = 'lab'`)
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and deleted_at is null returning id`,
  )
  const card = async (slug, title, line) => {
    const {
      rows: [row],
    } = await db.query(
      `insert into entries (collection, slug, position, data) values ('lab', $1, 1000, $2::jsonb) returning id`,
      [slug, JSON.stringify({ href: `/lab/#${slug}`, poster: '', clip: '' })],
    )
    await db.query(
      `insert into entry_translations (entry_id, locale, data, status)
       values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, 'ready')`,
      [row.id, JSON.stringify({ title, line }), JSON.stringify({ line: `RU ${slug}` })],
    )
    return row.id
  }
  const ids = {}
  for (const [slug, [title, line]] of Object.entries(was)) ids[slug] = await card(slug, title, line)
  const lab = async () => {
    const { rows } = await db.query(
      `select e.id, e.slug, e.version, e.position, e.data, t.locale, t.data as copy, t.status
         from entries e left join entry_translations t on t.entry_id = e.id
        where e.collection = 'lab' and e.deleted_at is null
        order by e.position, e.slug, t.locale`,
    )
    const by = {}
    for (const row of rows) {
      by[row.slug] ??= { id: row.id, version: row.version, position: Number(row.position), data: row.data }
      if (row.locale) by[row.slug][row.locale] = { copy: row.copy, status: row.status }
    }
    return by
  }

  await db.exec(file)
  const after = await lab()
  const renamed = {
    thermal: 'Heat Island Sandbox',
    globe: 'Bottleneck Globe',
    avatar: 'Voice State Cloud',
    camera: 'Optic Lab',
    legal: 'Adaptive AI Legal OS',
  }
  check(
    'five cards take the names and lines of the Lab catalog',
    Object.entries(renamed).every(([slug, title]) => after[slug].en.copy.title === title && after[slug].en.copy.line !== was[slug][1]),
    JSON.stringify(Object.fromEntries(Object.keys(renamed).map((slug) => [slug, after[slug].en.copy]))),
  )
  check(
    'the camera card has the line the owner approved, longer than the old limit of 160',
    after.camera.en.copy.line ===
      'How much of the picture will be sharp? Change the aperture, focal length or focus, and a thin-lens model shows the depth of field as numbers and in the viewfinder.',
  )
  check(
    'their Russian keeps its words and is behind English, and their versions go up by one',
    Object.keys(renamed).every(
      (slug) => after[slug].ru.copy.line === `RU ${slug}` && after[slug].ru.status === 'stale' && after[slug].version === 2,
    ),
  )
  check(
    'tactile-glitch is left as it was',
    after['tactile-glitch'].en.copy.line === was['tactile-glitch'][1] &&
      after['tactile-glitch'].ru.status === 'ready' &&
      after['tactile-glitch'].version === 1,
  )
  check(
    'qr-tree and web3 are added in English only, leading into the Lab, with a poster',
    ['qr-tree', 'web3'].every(
      (slug) =>
        after[slug]?.en?.status === 'ready' &&
        after[slug].ru === undefined &&
        after[slug].data.href === `/lab/#${slug}` &&
        existsSync(join(root, '..', 'public', after[slug].data.poster)),
    ),
    JSON.stringify({ qr: after['qr-tree'], web3: after.web3 }),
  )
  check('web3 is placed at 5500, between avatar and tactile-glitch, and qr-tree at 7500, between legal and 2048', after.web3.position === 5500 && after['qr-tree'].position === 7500)

  await db.exec(file)
  const again = await lab()
  check(
    'a second run changes nothing',
    Object.keys(again).length === Object.keys(after).length &&
      Object.keys(renamed).every((slug) => again[slug].version === 2) &&
      again['qr-tree'].id === after['qr-tree'].id,
  )

  await db.query(`update entries set deleted_at = now() where id = $1`, [ids.thermal])
  await card('thermal', 'Aeris Thermal Zero', 'A line someone wrote since.')
  await db.exec(file)
  const keptEdit = (await lab()).thermal
  check(
    'a line edited since is kept, and Russian stays as it was',
    keptEdit.en.copy.line === 'A line someone wrote since.' && keptEdit.ru.status === 'ready' && keptEdit.version === 1,
  )

  await db.query(`update entries set deleted_at = now() where collection = 'lab' and deleted_at is null`)
  await db.exec(file)
  check('a database with no Lab rows gets none', Object.keys(await lab()).length === 0)

  const before = existing.map((row) => row.id)
  await db.query(`delete from entries where collection = 'lab' and not (id = any($1::uuid[]))`, [before])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((row) => row.id)])
}

// ---------------------------------------------------------------------------
// 0066: the web3 card is hidden
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0066_the_web3_card_is_hidden.sql'), 'utf8')
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and slug in ('web3', 'qr-tree') and deleted_at is null returning id`,
  )
  const add = async (slug) =>
    (
      await db.query(
        `insert into entries (collection, slug, position, data) values ('lab', $1, 5500, $2::jsonb) returning id`,
        [slug, JSON.stringify({ href: `/lab/#${slug}`, poster: `/assets/lab/${slug}-v1.webp`, clip: '' })],
      )
    ).rows[0].id
  const web3 = await add('web3')
  const qrTree = await add('qr-tree')
  const state = async (id) =>
    (await db.query(`select is_visible, version, data from entries where id = $1`, [id])).rows[0]

  await db.exec(file)
  const hidden = await state(web3)
  check('the web3 card is hidden, and kept with its poster', hidden.is_visible === false && hidden.data.poster === '/assets/lab/web3-v1.webp')
  check("the row's version goes up by one", hidden.version === 2)
  const other = await state(qrTree)
  check('the other cards stay as they were', other.is_visible === true && other.version === 1)

  await db.exec(file)
  check('a second run changes nothing', (await state(web3)).version === 2)

  await db.query(`delete from entries where id = any($1::uuid[])`, [[web3, qrTree]])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((row) => row.id)])
}

// ---------------------------------------------------------------------------
// 0067: the Lab's pages are pages of the site
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0067_the_lab_pages_are_pages_of_the_site.sql'), 'utf8')
  // A site with content has a hero; the tests above may have taken theirs off.
  const { rows: heroes } = await db.query(`select id from blocks where type = 'hero' and deleted_at is null`)
  let hero = null
  if (heroes.length === 0) {
    const {
      rows: [home],
    } = await db.query(
      `insert into pages (slug, status) values ('home', 'published')
       on conflict (slug) do update set status = 'published' returning id`,
    )
    hero = (await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100) returning id`, [home.id])).rows[0].id
  }
  // The rows as version 51 has them, in place of whatever the replays above left.
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and deleted_at is null returning id`,
  )
  const clearLabPages = () => db.query(`delete from pages where slug = 'lab' or slug like 'lab/%'`)
  await clearLabPages()
  const ids = {}
  let position = 1000
  const row = async (slug, { visible = true, href = `/lab/#${slug}`, group, poster = `/assets/lab/${slug}-v1.webp`, clip = '' } = {}) => {
    position += 1000
    const data = { href, poster, clip, ...(group ? { group } : {}) }
    const {
      rows: [entry],
    } = await db.query(
      `insert into entries (collection, slug, position, is_visible, data) values ('lab', $1, $2, $3, $4::jsonb) returning id`,
      [slug, position, visible, JSON.stringify(data)],
    )
    await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2::jsonb, 'ready')`, [
      entry.id,
      JSON.stringify({ title: `${slug} title`, line: `${slug} line.` }),
    ])
    ids[slug] = entry.id
  }
  await row('globe', { clip: '/assets/lab/globe-v1.mp4' })
  await row('legal')
  await row('axiom', { group: 'webgl', clip: '/assets/lab/axiom-v1.mp4' })
  await row('tactile-glitch')
  await row('2048', { poster: '/assets/lab/2048-chosen.webp' })
  await row('hidden', { visible: false })
  await row('elsewhere', { href: 'https://example.com/elsewhere' })
  // An id the frame's own paths take, and one whose page sits in the Trash.
  await row('embed')
  await row('trashed')
  await db.query(`insert into pages (slug, status, deleted_at) values ('lab/trashed', 'published', now())`)

  const pages = async () => {
    const { rows } = await db.query(
      `select p.slug, p.status, p.seo, b.type, b.settings, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where (p.slug = 'lab' or p.slug like 'lab/%') and p.deleted_at is null
        order by p.slug, t.locale`,
    )
    const by = {}
    for (const page of rows) {
      by[page.slug] ??= { status: page.status, seo: page.seo, blocks: new Set(), settings: page.settings, locales: [] }
      if (page.type) by[page.slug].blocks.add(page.type)
      if (page.locale) by[page.slug].locales.push(page.locale)
      if (page.locale === 'en') by[page.slug].en = page.content
    }
    return by
  }
  const entries = async () => {
    const { rows } = await db.query(`select slug, version, data from entries where id = any($1::uuid[])`, [Object.values(ids)])
    return Object.fromEntries(rows.map((entry) => [entry.slug, entry]))
  }

  await db.exec(file)
  const after = await pages()
  const index = after.lab
  check(
    '/lab is a published page with one lab_index section, in English only',
    index?.status === 'published' &&
      [...index.blocks].join() === 'lab_index' &&
      index.locales.join() === 'en' &&
      index.en.title === 'Experiments I build to learn.' &&
      index.en.groups.webgl === 'WebGL' &&
      index.seo.en.title === 'Lab — Norayr Avetisyan',
    JSON.stringify(index),
  )
  const shown = ['2048', 'axiom', 'globe', 'legal', 'tactile-glitch']
  check(
    'each visible exhibit that leads into the Lab has a page with one lab_exhibit section naming it',
    Object.keys(after).sort().join() === ['lab', ...shown.map((slug) => `lab/${slug}`)].join() &&
      shown.every((slug) => {
        const page = after[`lab/${slug}`]
        return (
          page.status === 'published' &&
          [...page.blocks].join() === 'lab_exhibit' &&
          page.settings.exhibit === slug &&
          page.locales.join() === 'en' &&
          page.en.fullscreenLabel === 'Full screen' &&
          page.seo.en.title === `${slug} title — Lab` &&
          page.seo.en.description === `${slug} line.`
        )
      }),
    Object.keys(after).join(),
  )
  check(
    'the hidden row, a row leading off the site, a reserved id and a row whose page is in the Trash get no page',
    !after['lab/hidden'] && !after['lab/elsewhere'] && !after['lab/embed'] && !after['lab/trashed'],
  )

  const rows = await entries()
  check(
    "every row that led to the Lab's hash route leads to its page, under its group",
    rows.globe.data.href === '/lab/globe' &&
      rows.globe.data.group === 'projects' &&
      rows['tactile-glitch'].data.group === 'webgl' &&
      rows['2048'].data.group === 'games',
    JSON.stringify(rows),
  )
  check(
    'a row with no live page keeps its link and its version',
    ['hidden', 'embed', 'trashed'].every(
      (slug) => rows[slug].data.href === `/lab/#${slug}` && rows[slug].version === 1 && !('group' in rows[slug].data),
    ),
    JSON.stringify([rows.hidden, rows.embed, rows.trashed]),
  )
  check('a row already in a group keeps it', rows.axiom.data.group === 'webgl' && rows.axiom.data.href === '/lab/axiom')
  check(
    "a rebuilt exhibit's card shows the Lab's poster of it now, without its old clip, its version up once per change",
    rows.globe.data.poster === '/assets/lab/globe-v2.webp' &&
      rows.globe.data.clip === '' &&
      rows.globe.version === 3 &&
      rows.axiom.data.poster === '/assets/lab/axiom-v2.webp' &&
      rows.axiom.data.clip === '' &&
      rows.legal.data.poster === '/assets/lab/legal-v2.webp',
    JSON.stringify([rows.globe, rows.axiom, rows.legal]),
  )
  check(
    'a poster chosen since, and a row the Lab did not rebuild, keep theirs',
    rows['2048'].data.poster === '/assets/lab/2048-chosen.webp' &&
      rows['2048'].version === 2 &&
      rows.hidden.data.poster === '/assets/lab/hidden-v1.webp' &&
      rows.elsewhere.data.poster === '/assets/lab/elsewhere-v1.webp',
    JSON.stringify([rows['2048'], rows.hidden, rows.elsewhere]),
  )
  check(
    'a row leading off the site is left as it was',
    rows.elsewhere.data.href === 'https://example.com/elsewhere' && rows.elsewhere.version === 1 && !('group' in rows.elsewhere.data),
  )

  await db.query(`update pages set seo = '{"en":{"title":"A listing someone wrote"}}'::jsonb where slug = 'lab/globe'`)
  await db.exec(file)
  const again = await pages()
  const rowsAgain = await entries()
  check(
    'a second run changes nothing, and keeps a listing edited since',
    Object.keys(again).length === Object.keys(after).length &&
      Object.values(again).every((page) => page.blocks.size === 1 && page.locales.length === 1) &&
      again['lab/globe'].seo.en.title === 'A listing someone wrote' &&
      Object.values(rowsAgain).every((entry) => entry.version === rows[entry.slug].version),
  )

  const { rows: offHeroes } = await db.query(
    `update blocks set deleted_at = now() where type = 'hero' and deleted_at is null returning id`,
  )
  await clearLabPages()
  await db.query(`update entries set data = data || '{"href": "/lab/#globe", "poster": "/assets/lab/globe-v1.webp"}'::jsonb where id = $1`, [
    ids.globe,
  ])
  await db.exec(file)
  const bare = (await entries()).globe.data
  check(
    'a database without the site gets no Lab pages, and its rows keep their links and posters',
    Object.keys(await pages()).length === 0 && bare.href === '/lab/#globe' && bare.poster === '/assets/lab/globe-v1.webp',
  )
  await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [offHeroes.map((block) => block.id)])

  await clearLabPages()
  await db.query(`delete from entries where id = any($1::uuid[])`, [Object.values(ids)])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((entry) => entry.id)])
  if (hero) await db.query(`delete from blocks where id = $1`, [hero])
}

// ---------------------------------------------------------------------------
// 0068: three more Lab exhibits have pages
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0068_three_more_lab_exhibits_have_pages.sql'), 'utf8')
  const NEW = ['modulor', 'aero', 'hands-free']
  const { rows: heroes } = await db.query(`select id from blocks where type = 'hero' and deleted_at is null`)
  let hero = null
  if (heroes.length === 0) {
    const {
      rows: [home],
    } = await db.query(
      `insert into pages (slug, status) values ('home', 'published')
       on conflict (slug) do update set status = 'published' returning id`,
    )
    hero = (await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100) returning id`, [home.id])).rows[0].id
  }
  // The collection as version 52 has it, in place of whatever the replays above left.
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and deleted_at is null returning id`,
  )
  const clearPages = () => db.query(`delete from pages where slug = any($1::text[])`, [NEW.map((slug) => `lab/${slug}`)])
  await clearPages()
  const {
    rows: [qrTree],
  } = await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     values ('lab', 'qr-tree', 7500, true, '{"href":"/lab/qr-tree","poster":"/assets/lab/qr-tree-v1.webp","clip":"","group":"projects"}'::jsonb)
     returning id`,
  )
  const ours = () => db.query(`select id from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])

  const rows = async () => {
    const { rows } = await db.query(
      `select e.slug, e.position, e.is_visible, e.version, e.data, t.locale, t.data as copy, t.status
         from entries e
         left join entry_translations t on t.entry_id = e.id
        where e.collection = 'lab' and e.deleted_at is null and e.slug = any($1::text[])
        order by e.slug, t.locale`,
      [NEW],
    )
    const by = {}
    for (const row of rows) {
      by[row.slug] ??= { ...row, locales: [] }
      if (row.locale) by[row.slug].locales.push(row.locale)
    }
    return by
  }
  const pages = async () => {
    const { rows } = await db.query(
      `select p.slug, p.status, p.seo, b.type, b.settings, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = any($1::text[]) and p.deleted_at is null
        order by p.slug, t.locale`,
      [NEW.map((slug) => `lab/${slug}`)],
    )
    const by = {}
    for (const page of rows) {
      by[page.slug] ??= { status: page.status, seo: page.seo, blocks: [], settings: page.settings, locales: [] }
      if (page.type) by[page.slug].blocks.push(page.type)
      if (page.locale) by[page.slug].locales.push(page.locale)
      if (page.locale === 'en') by[page.slug].en = page.content
    }
    return by
  }

  await db.exec(file)
  const after = await rows()
  check(
    "each new exhibit joins the collection with the Lab catalog's name and line, in English only",
    after.modulor?.copy.title === 'Modular Type Poster' &&
      after.aero?.copy.title === 'Lift & Drag Tunnel' &&
      after['hands-free']?.copy.line ===
        'Control a screen without touching it: point to move, pinch to click, carry to drag. One webcam, and the hand model runs in your browser.' &&
      NEW.every((slug) => after[slug].locales.join() === 'en' && after[slug].status === 'ready'),
    JSON.stringify(after),
  )
  check(
    'each leads to its page, under Projects, with its -v1 poster and no clip, between QR Tree and the games',
    NEW.every((slug) => {
      const row = after[slug]
      return (
        row.is_visible &&
        row.data.href === `/lab/${slug}` &&
        row.data.group === 'projects' &&
        row.data.poster === `/assets/lab/${slug}-v1.webp` &&
        row.data.clip === '' &&
        Number(row.position) > 7500 &&
        Number(row.position) < 8000
      )
    }) &&
      Number(after.modulor.position) < Number(after.aero.position) &&
      Number(after.aero.position) < Number(after['hands-free'].position),
  )
  const made = await pages()
  check(
    'each gets a published page with one lab_exhibit section naming it, and a listing of its name and line',
    NEW.every((slug) => {
      const page = made[`lab/${slug}`]
      return (
        page?.status === 'published' &&
        page.blocks.join() === 'lab_exhibit' &&
        page.settings.exhibit === slug &&
        page.locales.join() === 'en' &&
        page.en.exitLabel === 'Exit full screen' &&
        page.seo.en.title === `${after[slug].copy.title} — Lab` &&
        page.seo.en.description === after[slug].copy.line
      )
    }),
    JSON.stringify(made),
  )

  await db.exec(file)
  const again = await rows()
  const madeAgain = await pages()
  check(
    'a second run changes nothing',
    JSON.stringify(again) === JSON.stringify(after) && JSON.stringify(madeAgain) === JSON.stringify(made),
    JSON.stringify([again, madeAgain]),
  )

  // A row someone made by hand, hidden, and the database again without the three.
  await clearPages()
  await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'aero', 100, false, '{"href":"/lab/#aero","poster":"/assets/lab/aero-chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await rows()
  const pagesByHand = await pages()
  check(
    'a row made by hand keeps its copy, its place and its link, and a hidden one gets no page',
    byHand.aero.copy.title === 'A name someone wrote' &&
      Number(byHand.aero.position) === 100 &&
      byHand.aero.data.href === '/lab/#aero' &&
      !byHand.aero.is_visible &&
      !pagesByHand['lab/aero'] &&
      Boolean(pagesByHand['lab/modulor']) &&
      Boolean(pagesByHand['lab/hands-free']),
    JSON.stringify([byHand.aero, Object.keys(pagesByHand)]),
  )

  const { rows: offHeroes } = await db.query(
    `update blocks set deleted_at = now() where type = 'hero' and deleted_at is null returning id`,
  )
  await clearPages()
  await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  await db.exec(file)
  check(
    'a database without the site gets no rows and no pages',
    Object.keys(await rows()).length === 0 && Object.keys(await pages()).length === 0,
  )
  await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [offHeroes.map((block) => block.id)])

  await clearPages()
  await db.query(`delete from entries where id = any($1::uuid[])`, [[qrTree.id, ...(await ours()).rows.map((entry) => entry.id)]])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((entry) => entry.id)])
  if (hero) await db.query(`delete from blocks where id = $1`, [hero])
}

// ---------------------------------------------------------------------------
// 0069: the Lab has no WebGL group
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0069_the_lab_has_no_webgl_group.sql'), 'utf8')
  // The Lab as version 54 has it, in place of whatever the replays above left.
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and deleted_at is null returning id`,
  )
  const clearLabPages = () => db.query(`delete from pages where slug = 'lab' or slug like 'lab/%'`)
  await clearLabPages()
  const ids = {}
  const row = async (slug, { visible = true, group } = {}) => {
    const data = { href: `/lab/${slug}`, poster: `/assets/lab/${slug}-v2.webp`, clip: '', ...(group ? { group } : {}) }
    const {
      rows: [entry],
    } = await db.query(
      `insert into entries (collection, slug, position, is_visible, data) values ('lab', $1, 1000, $2, $3::jsonb) returning id`,
      [slug, visible, JSON.stringify(data)],
    )
    await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2::jsonb, 'ready')`, [
      entry.id,
      JSON.stringify({ title: `${slug} title`, line: `${slug} line.` }),
    ])
    ids[slug] = entry.id
  }
  await row('globe', { group: 'projects' })
  await row('tactile-glitch', { group: 'webgl' })
  await row('web3', { visible: false })
  await row('filed-by-hand', { group: 'webgl' })
  await row('2048', { group: 'games' })
  const page = async (slug, type, settings, content) => {
    const {
      rows: [made],
    } = await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])
    const {
      rows: [section],
    } = await db.query(`insert into blocks (page_id, type, position, settings) values ($1, $2, 1000, $3::jsonb) returning id`, [
      made.id,
      type,
      JSON.stringify(settings),
    ])
    await db.query(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2::jsonb, 'ready')`, [
      section.id,
      JSON.stringify(content),
    ])
  }
  const exhibitLabels = { backLabel: 'Lab', fullscreenLabel: 'Full screen', exitLabel: 'Exit full screen' }
  await page('lab', 'lab_index', {}, {
    sectionLabel: 'Lab',
    title: 'Experiments I build to learn.',
    description: 'Simulations, 3D and games.',
    groups: { projects: 'Projects', webgl: 'WebGL', games: 'Games' },
  })
  await page('lab/globe', 'lab_exhibit', { exhibit: 'globe' }, exhibitLabels)
  await page('lab/tactile-glitch', 'lab_exhibit', { exhibit: 'tactile-glitch' }, exhibitLabels)

  const state = async () => {
    const { rows: entries } = await db.query(
      `select slug, deleted_at is not null as trashed, version, data from entries where id = any($1::uuid[]) order by slug`,
      [Object.values(ids)],
    )
    const { rows: pages } = await db.query(
      `select p.slug, p.deleted_at is not null as trashed, b.deleted_at is not null as section_trashed, t.content
         from pages p
         join blocks b on b.page_id = p.id
         join block_translations t on t.block_id = b.id
        where p.slug = 'lab' or p.slug like 'lab/%'
        order by p.slug`,
    )
    return {
      entries: Object.fromEntries(entries.map((entry) => [entry.slug, entry])),
      pages: Object.fromEntries(pages.map((lab) => [lab.slug, lab])),
    }
  }

  await db.exec(file)
  const after = await state()
  check(
    "tactile-glitch's page goes to the Trash with its section on it, and the other pages stay",
    after.pages['lab/tactile-glitch'].trashed &&
      !after.pages['lab/tactile-glitch'].section_trashed &&
      !after.pages['lab/globe'].trashed &&
      !after.pages.lab.trashed,
    JSON.stringify(after.pages),
  )
  check(
    'the tactile-glitch and web3 rows go to the Trash with their copy and posters, one version on',
    ['tactile-glitch', 'web3'].every(
      (slug) =>
        after.entries[slug].trashed && after.entries[slug].version === 2 && after.entries[slug].data.poster === `/assets/lab/${slug}-v2.webp`,
    ) &&
      !after.entries.globe.trashed &&
      after.entries.globe.version === 1 &&
      !after.entries['2048'].trashed,
    JSON.stringify(after.entries),
  )
  check(
    'the index keeps its Projects and Games headings and loses WebGL',
    Object.keys(after.pages.lab.content.groups).sort().join() === 'games,projects' &&
      after.pages.lab.content.groups.projects === 'Projects' &&
      after.pages.lab.content.groups.games === 'Games' &&
      after.pages.lab.content.title === 'Experiments I build to learn.',
    JSON.stringify(after.pages.lab.content),
  )
  check(
    'a row filed under WebGL by hand moves to Projects, one version on, and the others keep their groups',
    after.entries['filed-by-hand'].data.group === 'projects' &&
      after.entries['filed-by-hand'].version === 2 &&
      !after.entries['filed-by-hand'].trashed &&
      after.entries.globe.data.group === 'projects' &&
      after.entries['2048'].data.group === 'games',
  )

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await clearLabPages()
  await db.query(`delete from entries where id = any($1::uuid[])`, [Object.values(ids)])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((entry) => entry.id)])
}

// ---------------------------------------------------------------------------
// 0070: Black Hole and Organic Pattern have pages
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0070_black_hole_and_organic_pattern_have_pages.sql'), 'utf8')
  const NEW = ['black-hole', 'organic-pattern']
  const { rows: heroes } = await db.query(`select id from blocks where type = 'hero' and deleted_at is null`)
  let hero = null
  if (heroes.length === 0) {
    const {
      rows: [home],
    } = await db.query(
      `insert into pages (slug, status) values ('home', 'published')
       on conflict (slug) do update set status = 'published' returning id`,
    )
    hero = (await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100) returning id`, [home.id])).rows[0].id
  }
  // The collection as version 55 has it around the new rows, in place of whatever the replays above left.
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and deleted_at is null returning id`,
  )
  const clearPages = () => db.query(`delete from pages where slug = any($1::text[])`, [NEW.map((slug) => `lab/${slug}`)])
  await clearPages()
  const { rows: around } = await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '', 'clip', '', 'group', 'projects')
       from (values ('modulor', 7600), ('aero', 7700), ('hands-free', 7800)) as n(slug, position)
     returning id`,
  )

  const rows = async () => {
    const { rows } = await db.query(
      `select e.slug, e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status
         from entries e
         left join entry_translations t on t.entry_id = e.id
        where e.collection = 'lab' and e.deleted_at is null and e.slug = any($1::text[])
        order by e.slug, t.locale`,
      [NEW],
    )
    const by = {}
    for (const row of rows) {
      by[row.slug] ??= { ...row, locales: [] }
      if (row.locale) by[row.slug].locales.push(row.locale)
    }
    return by
  }
  const pages = async () => {
    const { rows } = await db.query(
      `select p.slug, p.status, p.seo, b.type, b.settings, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = any($1::text[]) and p.deleted_at is null
        order by p.slug, t.locale`,
      [NEW.map((slug) => `lab/${slug}`)],
    )
    const by = {}
    for (const page of rows) {
      by[page.slug] ??= { status: page.status, seo: page.seo, blocks: [], settings: page.settings, locales: [] }
      if (page.type) by[page.slug].blocks.push(page.type)
      if (page.locale) by[page.slug].locales.push(page.locale)
      if (page.locale === 'en') by[page.slug].en = page.content
    }
    return by
  }

  await db.exec(file)
  const after = await rows()
  check(
    "each new exhibit joins the collection with the Lab catalog's name and line, in English only",
    after['black-hole']?.copy.title === 'Black Hole' &&
      after['organic-pattern']?.copy.title === 'Organic Pattern' &&
      after['organic-pattern'].copy.line ===
        'Fitting an organic pattern to a logo takes hours by hand. Choose a picture and a pattern grows in its shape on your GPU, ready to save as a PNG for print. Your picture never leaves the page.' &&
      NEW.every((slug) => after[slug].locales.join() === 'en' && after[slug].status === 'ready'),
    JSON.stringify(after),
  )
  check(
    'each leads to its page, under Projects, with its -v1 poster and no clip: Organic Pattern after MODULOR, Black Hole after aero',
    NEW.every((slug) => {
      const row = after[slug]
      return (
        row.is_visible &&
        row.data.href === `/lab/${slug}` &&
        row.data.group === 'projects' &&
        row.data.poster === `/assets/lab/${slug}-v1.webp` &&
        row.data.clip === ''
      )
    }) &&
      Number(after['organic-pattern'].position) > 7600 &&
      Number(after['organic-pattern'].position) < 7700 &&
      Number(after['black-hole'].position) > 7700 &&
      Number(after['black-hole'].position) < 7800,
  )
  const made = await pages()
  check(
    'each gets a published page with one lab_exhibit section naming it, and a listing of its name and line',
    NEW.every((slug) => {
      const page = made[`lab/${slug}`]
      return (
        page?.status === 'published' &&
        page.blocks.join() === 'lab_exhibit' &&
        page.settings.exhibit === slug &&
        page.locales.join() === 'en' &&
        page.en.exitLabel === 'Exit full screen' &&
        page.seo.en.title === `${after[slug].copy.title} — Lab` &&
        page.seo.en.description === after[slug].copy.line
      )
    }),
    JSON.stringify(made),
  )

  await db.exec(file)
  check(
    'a second run changes nothing',
    JSON.stringify(await rows()) === JSON.stringify(after) && JSON.stringify(await pages()) === JSON.stringify(made),
  )

  // A row someone made by hand, hidden.
  await clearPages()
  await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'black-hole', 100, false, '{"href":"/lab/black-hole","poster":"/assets/lab/black-hole-chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await rows()
  const pagesByHand = await pages()
  check(
    'a row made by hand keeps its copy and its place, and a hidden one gets no page',
    byHand['black-hole'].copy.title === 'A name someone wrote' &&
      Number(byHand['black-hole'].position) === 100 &&
      !byHand['black-hole'].is_visible &&
      !pagesByHand['lab/black-hole'] &&
      Boolean(pagesByHand['lab/organic-pattern']),
    JSON.stringify([byHand['black-hole'], Object.keys(pagesByHand)]),
  )

  const { rows: offHeroes } = await db.query(
    `update blocks set deleted_at = now() where type = 'hero' and deleted_at is null returning id`,
  )
  await clearPages()
  await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  await db.exec(file)
  check(
    'a database without the site gets no rows and no pages',
    Object.keys(await rows()).length === 0 && Object.keys(await pages()).length === 0,
  )
  await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [offHeroes.map((block) => block.id)])

  await clearPages()
  await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  await db.query(`delete from entries where id = any($1::uuid[])`, [around.map((entry) => entry.id)])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((entry) => entry.id)])
  if (hero) await db.query(`delete from blocks where id = $1`, [hero])
}

// ---------------------------------------------------------------------------
// 0071: Arcade and Cyber City have pages, and 2048 and bomber leave
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0071_arcade_and_cyber_city_have_pages.sql'), 'utf8')
  const NEW = ['arcade', 'cyber-city']
  const OLD = ['2048', 'bomber']
  const { rows: heroes } = await db.query(`select id from blocks where type = 'hero' and deleted_at is null`)
  let hero = null
  if (heroes.length === 0) {
    const {
      rows: [home],
    } = await db.query(
      `insert into pages (slug, status) values ('home', 'published')
       on conflict (slug) do update set status = 'published' returning id`,
    )
    hero = (await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100) returning id`, [home.id])).rows[0].id
  }
  // The collection as version 56 has it around these rows, in place of whatever the replays above left.
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and deleted_at is null returning id`,
  )
  const labPages = [...NEW, ...OLD, 'hands-free'].map((slug) => `lab/${slug}`)
  const clearPages = () => db.query(`delete from pages where slug = any($1::text[])`, [labPages])
  await clearPages()
  const { rows: around } = await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v2.webp', 'clip', '', 'group', n.grp)
       from (values ('hands-free', 7800, 'projects'), ('2048', 8000, 'games'), ('bomber', 9000, 'games')) as n(slug, position, grp)
     returning id`,
  )
  const exhibitLabels = { backLabel: 'Lab', fullscreenLabel: 'Full screen', exitLabel: 'Exit full screen' }
  for (const slug of ['hands-free', ...OLD]) {
    const {
      rows: [made],
    } = await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [`lab/${slug}`])
    const {
      rows: [section],
    } = await db.query(`insert into blocks (page_id, type, position, settings) values ($1, 'lab_exhibit', 1000, $2::jsonb) returning id`, [
      made.id,
      JSON.stringify({ exhibit: slug }),
    ])
    await db.query(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2::jsonb, 'ready')`, [
      section.id,
      JSON.stringify(exhibitLabels),
    ])
  }

  const rows = async () => {
    const { rows } = await db.query(
      `select e.slug, e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status
         from entries e
         left join entry_translations t on t.entry_id = e.id
        where e.collection = 'lab' and e.deleted_at is null and e.slug = any($1::text[])
        order by e.slug, t.locale`,
      [NEW],
    )
    const by = {}
    for (const row of rows) {
      by[row.slug] ??= { ...row, locales: [] }
      if (row.locale) by[row.slug].locales.push(row.locale)
    }
    return by
  }
  const pages = async () => {
    const { rows } = await db.query(
      `select p.slug, p.status, p.seo, b.type, b.settings, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = any($1::text[]) and p.deleted_at is null
        order by p.slug, t.locale`,
      [NEW.map((slug) => `lab/${slug}`)],
    )
    const by = {}
    for (const page of rows) {
      by[page.slug] ??= { status: page.status, seo: page.seo, blocks: [], settings: page.settings, locales: [] }
      if (page.type) by[page.slug].blocks.push(page.type)
      if (page.locale) by[page.slug].locales.push(page.locale)
      if (page.locale === 'en') by[page.slug].en = page.content
    }
    return by
  }
  const retired = async () => {
    const { rows: entries } = await db.query(
      `select slug, deleted_at is not null as trashed, version, data from entries
        where collection = 'lab' and slug = any($1::text[]) order by slug`,
      [[...OLD, 'hands-free']],
    )
    const { rows: pages } = await db.query(
      `select p.slug, p.deleted_at is not null as trashed, b.deleted_at is not null as section_trashed
         from pages p join blocks b on b.page_id = p.id
        where p.slug = any($1::text[]) order by p.slug`,
      [[...OLD, 'hands-free'].map((slug) => `lab/${slug}`)],
    )
    return {
      entries: Object.fromEntries(entries.map((entry) => [entry.slug, entry])),
      pages: Object.fromEntries(pages.map((page) => [page.slug, page])),
    }
  }

  await db.exec(file)
  const after = await rows()
  check(
    "Arcade and Cyber City join the collection with the Lab catalog's names and lines, in English only",
    after.arcade?.copy.title === 'Arcade' &&
      after['cyber-city']?.copy.title === 'Cyber City' &&
      after.arcade.copy.line ===
        "A daily challenge usually needs a server. Here today's date is the seed: three games build the same levels on every device, and your best stays on yours." &&
      after['cyber-city'].copy.line ===
        'In most city games, traffic is a number. Here every car finds its own way to work and waits at your lights, so where you lay roads decides the commute.' &&
      NEW.every((slug) => after[slug].locales.join() === 'en' && after[slug].status === 'ready'),
    JSON.stringify(after),
  )
  check(
    'each leads to its page, under Games, with its -v1 poster and no clip: Arcade where 2048 and bomber were, Cyber City after it',
    NEW.every((slug) => {
      const row = after[slug]
      return (
        row.is_visible &&
        row.data.href === `/lab/${slug}` &&
        row.data.group === 'games' &&
        row.data.poster === `/assets/lab/${slug}-v1.webp` &&
        row.data.clip === ''
      )
    }) &&
      Number(after.arcade.position) > 8000 &&
      Number(after.arcade.position) < 9000 &&
      Number(after['cyber-city'].position) > 9000,
  )
  const made = await pages()
  check(
    'each gets a published page with one lab_exhibit section naming it, and a listing of its name and line',
    NEW.every((slug) => {
      const page = made[`lab/${slug}`]
      return (
        page?.status === 'published' &&
        page.blocks.join() === 'lab_exhibit' &&
        page.settings.exhibit === slug &&
        page.locales.join() === 'en' &&
        page.en.exitLabel === 'Exit full screen' &&
        page.seo.en.title === `${after[slug].copy.title} — Lab` &&
        page.seo.en.description === after[slug].copy.line
      )
    }),
    JSON.stringify(made),
  )
  const gone = await retired()
  check(
    "2048's and bomber's pages go to the Trash with their sections on them, and hands-free's stays",
    OLD.every((slug) => gone.pages[`lab/${slug}`].trashed && !gone.pages[`lab/${slug}`].section_trashed) &&
      !gone.pages['lab/hands-free'].trashed,
    JSON.stringify(gone.pages),
  )
  check(
    'the 2048 and bomber rows go to the Trash with their posters, one version on, and hands-free is left as it was',
    OLD.every(
      (slug) =>
        gone.entries[slug].trashed && gone.entries[slug].version === 2 && gone.entries[slug].data.poster === `/assets/lab/${slug}-v2.webp`,
    ) &&
      !gone.entries['hands-free'].trashed &&
      gone.entries['hands-free'].version === 1,
    JSON.stringify(gone.entries),
  )

  await db.exec(file)
  check(
    'a second run changes nothing',
    JSON.stringify(await rows()) === JSON.stringify(after) &&
      JSON.stringify(await pages()) === JSON.stringify(made) &&
      JSON.stringify(await retired()) === JSON.stringify(gone),
  )

  // A row someone made by hand, hidden.
  await db.query(`delete from pages where slug = any($1::text[])`, [NEW.map((slug) => `lab/${slug}`)])
  await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'arcade', 100, false, '{"href":"/lab/arcade","poster":"/assets/lab/arcade-chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await rows()
  const pagesByHand = await pages()
  check(
    'a row made by hand keeps its copy and its place, and a hidden one gets no page',
    byHand.arcade.copy.title === 'A name someone wrote' &&
      Number(byHand.arcade.position) === 100 &&
      !byHand.arcade.is_visible &&
      !pagesByHand['lab/arcade'] &&
      Boolean(pagesByHand['lab/cyber-city']),
    JSON.stringify([byHand.arcade, Object.keys(pagesByHand)]),
  )

  const { rows: offHeroes } = await db.query(
    `update blocks set deleted_at = now() where type = 'hero' and deleted_at is null returning id`,
  )
  await db.query(`delete from pages where slug = any($1::text[])`, [NEW.map((slug) => `lab/${slug}`)])
  await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  await db.exec(file)
  check(
    'a database without the site gets no new rows and no new pages',
    Object.keys(await rows()).length === 0 && Object.keys(await pages()).length === 0,
  )
  await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [offHeroes.map((block) => block.id)])

  await clearPages()
  await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  await db.query(`delete from entries where id = any($1::uuid[])`, [around.map((entry) => entry.id)])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((entry) => entry.id)])
  if (hero) await db.query(`delete from blocks where id = $1`, [hero])
}

// ---------------------------------------------------------------------------
// 0072: Yerevan Hood is the fifth case, and /work shows every project
// ---------------------------------------------------------------------------
{
  // The pages as version 57 has them, set up here rather than taken from the replays above.
  const file = readFileSync(join(root, 'migrations', '0072_yerevan_hood_is_the_fifth_case.sql'), 'utf8')
  const pageId = async (slug) =>
    (
      await db.query(
        `insert into pages (slug, status) values ($1, 'published')
         on conflict (slug) do update set status = 'published' returning id`,
        [slug],
      )
    ).rows[0].id
  const putBlock = async (slug, type, anchor, en, ru) => {
    const page = await pageId(slug)
    await db.query(
      `update blocks set deleted_at = now()
        where page_id = $1 and type = $2 and anchor_id is not distinct from $3 and deleted_at is null`,
      [page, type, anchor],
    )
    const {
      rows: [block],
    } = await db.query(`insert into blocks (page_id, type, position, anchor_id) values ($1, $2, 500, $3) returning id`, [
      page,
      type,
      anchor,
    ])
    await db.query(
      `insert into block_translations (block_id, locale, content, status)
       values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, 'ready')`,
      [block.id, JSON.stringify(en), JSON.stringify(ru)],
    )
    return block.id
  }
  const words = async (id, locale) =>
    (await db.query(`select content from block_translations where block_id = $1 and locale = $2`, [id, locale])).rows[0]?.content
  const version = async (id) => Number((await db.query(`select version from blocks where id = $1`, [id])).rows[0].version)

  const { rows: heroes } = await db.query(`select 1 from blocks where type = 'hero' and deleted_at is null`)
  const hero = heroes.length === 0 ? await putBlock('home', 'hero', 'hero', { subtitle: 'Engineer' }, {}) : null
  await db.query(`delete from pages where slug = 'work/yerevan-hood'`)

  const cases = [{ page: 'work/yerkir', image: '/y.webp' }, { page: 'work/proof' }, { page: 'work/nova-prism' }, { page: 'work/norav', image: '/n.webp' }]
  const lists = {
    home: await putBlock('home', 'work_index', 'case-studies', { title: 'Products.', items: cases }, { title: 'Продукты.' }),
    work: await putBlock('work', 'work_index', 'case-studies', { title: 'Products.', items: cases }, { title: 'Продукты.' }),
  }
  const intro = await putBlock(
    'work',
    'projects_intro',
    'work-intro',
    { title: 'Four products, four demos.', body: 'Old.', imageAlt: 'A chart.' },
    { title: 'Четыре продукта, четыре демо.', body: 'Старое.', imageAlt: 'График.' },
  )
  const shot = (image) => ({ image, href: '/work/nova-prism', alt: 'A screen', caption: '' })
  const gallery = await putBlock(
    'work',
    'gallery',
    'screens',
    {
      title: 'Screens.',
      images: ['trading-v1', 'landing-v1', 'positions-poster-v1', 'a', 'b', 'c'].map((name) => shot(`/assets/case-studies/nova-prism/${name}.webp`)),
    },
    { title: 'Экраны.', images: [1, 2, 3, 4, 5, 6].map(() => ({ alt: 'Экран', caption: '' })) },
  )
  const numbers = await putBlock(
    'work',
    'metrics',
    'in-numbers',
    { items: ['a', 'b', 'c', 'typed Socket.IO events', 'e', 'f'].map((label) => ({ value: '1', label, source: 'S' })) },
    { items: ['а', 'б', 'в', 'типизированных событий Socket.IO', 'д', 'е'].map((label) => ({ value: '1', label, source: 'S' })) },
  )
  const tools = await putBlock(
    'work',
    'tool_stack',
    'built-with',
    { tools: ['Pg', 'Sb', 'Gm', 'Fy', 'Socket.IO', 'Drizzle', 'Nx', 'Vi'].map((name) => ({ mark: name.slice(0, 2), name, note: 'Note' })) },
    { tools: [1, 2, 3, 4, 5, 6, 7, 8].map(() => ({ note: 'Заметка' })) },
  )
  const yerkir = await putBlock(
    'work/yerkir',
    'case_study',
    null,
    { title: 'Yerkir Real Estate', outcome: 'In production. The CRM is served from Cloudflare Pages. On 14 December.' },
    { outcome: 'В продакшене. CRM раздаётся с Cloudflare Pages. На 14 декабря.' },
  )
  const watched = [lists.home, lists.work, intro, gallery, numbers, tools, yerkir]
  const versions = await Promise.all(watched.map(version))

  await db.exec(file)

  const { rows: made } = await db.query(
    `select b.type, b.anchor_id, b.settings, en.content as en, ru.content as ru, p.seo
       from blocks b join pages p on p.id = b.page_id
       join block_translations en on en.block_id = b.id and en.locale = 'en'
       join block_translations ru on ru.block_id = b.id and ru.locale = 'ru'
      where p.slug = 'work/yerevan-hood' and p.status = 'published' and b.deleted_at is null
      order by b.position`,
  )
  const study = made[0]
  check(
    '/work/yerevan-hood is published with its case study and the ask, in both languages',
    made.map((row) => row.type).join() === 'case_study,cta_banner' &&
      study.en.title === 'Yerevan Hood' &&
      study.en.figures.length === 5 &&
      study.ru.figures.length === 5 &&
      study.en.decisions.length === study.ru.decisions.length &&
      study.en.metrics.length === study.ru.metrics.length &&
      study.en.links.length === study.ru.links.length &&
      made[1].settings.primaryHref === '/contact' &&
      study.seo.en.title.startsWith('Yerevan Hood') &&
      study.seo.ru.title.startsWith('Yerevan Hood'),
    JSON.stringify(made.map((row) => row.type)),
  )
  check(
    "its copy credits the art to Google's image model, and never calls it hand-painted",
    /AI-generated/.test(study.en.context) && /Google/.test(study.ru.context) && !/hand-painted|рисован/i.test(JSON.stringify(made)),
  )
  const home = await words(lists.home, 'en')
  check(
    'both case lists end with Yerevan Hood, and Nova Prism gets its trading screen',
    home.items.length === 5 &&
      home.items[4].page === 'work/yerevan-hood' &&
      home.items[4].image === '/assets/case-studies/yerevan-hood/night-desktop-v1.webp' &&
      home.items[2].image === '/assets/case-studies/nova-prism/trading-desktop-v2.webp' &&
      home.items[0].image === '/y.webp' &&
      JSON.stringify(await words(lists.work, 'en')) === JSON.stringify(home),
  )
  check(
    "/work's intro counts five projects, in both languages, and keeps its picture's words",
    (await words(intro, 'en')).title === 'Five projects, four demos.' &&
      (await words(intro, 'ru')).title === 'Пять проектов, четыре демо.' &&
      (await words(intro, 'en')).imageAlt === 'A chart.',
  )
  const screens = await words(gallery, 'en')
  check(
    "/work's gallery shows one screen of each project, and the Russian list lines up",
    screens.images.length === 5 &&
      new Set(screens.images.map((image) => image.href)).size === 4 &&
      (await words(gallery, 'ru')).images.length === 5 &&
      screens.title === 'Screens.',
  )
  check(
    "/work's numbers trade the Socket.IO events for Yerkir's tests, in both languages",
    (await words(numbers, 'en')).items[3].source === 'Yerkir Real Estate' &&
      (await words(numbers, 'ru')).items[3].label === 'тестов бэкенда' &&
      (await words(numbers, 'en')).items[4].label === 'e',
  )
  check(
    "/work's tools trade Socket.IO and Drizzle for PixiJS and Django",
    (await words(tools, 'en')).tools.slice(4, 6).map((tool) => tool.name).join() === 'PixiJS,Django' &&
      (await words(tools, 'ru')).tools[5].note === 'API Yerkir, с Celery и RabbitMQ' &&
      (await words(tools, 'en')).tools.length === 8,
  )
  check(
    "/work/yerkir's outcome no longer names where the CRM is served from",
    (await words(yerkir, 'en')).outcome === 'In production. On 14 December.' &&
      (await words(yerkir, 'ru')).outcome === 'В продакшене. На 14 декабря.',
  )
  const bumped = await Promise.all(watched.map(version))
  check('every changed section has its version up by one', bumped.every((value, index) => value === versions[index] + 1), JSON.stringify(bumped))

  await db.exec(file)
  const again = await Promise.all(watched.map(version))
  const { rows: twice } = await db.query(
    `select count(*)::int as n from blocks b join pages p on p.id = b.page_id where p.slug = 'work/yerevan-hood' and b.deleted_at is null`,
  )
  check(
    'a second run changes nothing',
    again.every((value, index) => value === bumped[index]) && twice[0].n === 2 && (await words(lists.home, 'en')).items.length === 5,
  )

  // A database without the site's pages is left as it was.
  const { rows: offHeroes } = await db.query(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null returning id`)
  await db.query(`delete from pages where slug = 'work/yerevan-hood'`)
  await db.exec(file)
  const { rows: none } = await db.query(`select 1 from pages where slug = 'work/yerevan-hood'`)
  check('a database without the site gets no new page', none.length === 0)
  await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [offHeroes.map((block) => block.id)])

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [watched])
  if (hero) await db.query(`delete from blocks where id = $1`, [hero])
}

// ---------------------------------------------------------------------------
// 0073: a case study's link preview is its lead screenshot
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0073_case_studies_share_their_lead_screenshot.sql'), 'utf8')
  const listing = (title) => ({ en: { title, description: 'In English.' }, ru: { title, description: 'По-русски.' } })
  const setPage = async (slug, seo) => {
    await db.query(
      `insert into pages (slug, status, seo) values ($1, 'published', $2::jsonb)
       on conflict (slug) do update set status = 'published', seo = excluded.seo, deleted_at = null`,
      [slug, JSON.stringify(seo)],
    )
  }
  const seoOf = async (slug) => (await db.query(`select seo from pages where slug = $1`, [slug])).rows[0]?.seo
  const slugs = ['work/yerkir', 'work/nova-prism', 'work/norav', 'work/yerevan-hood', 'work/proof']
  const before = Object.fromEntries(await Promise.all(slugs.map(async (slug) => [slug, await seoOf(slug)])))

  for (const slug of slugs) await setPage(slug, listing(slug))
  // A page whose owner chose an image keeps it.
  await setPage('work/norav', { ...listing('work/norav'), en: { title: 'work/norav', ogImage: '/og/mine.png', ogImageAlt: 'Mine' } })

  await db.exec(file)
  const yerkir = await seoOf('work/yerkir')
  const hood = await seoOf('work/yerevan-hood')
  check(
    'a case with screenshots shares its lead screenshot in both languages, as a JPEG',
    yerkir.en.ogImage === '/assets/share/yerkir-v1.jpg' &&
      yerkir.ru.ogImage === yerkir.en.ogImage &&
      (await seoOf('work/nova-prism')).en.ogImage === '/assets/share/nova-prism-v1.jpg' &&
      hood.ru.ogImage === '/assets/share/yerevan-hood-v1.jpg',
    JSON.stringify(yerkir),
  )
  check(
    "each language describes the image in the figure's own words, under 200 characters",
    hood.en.ogImageAlt.startsWith('The title screen: the Yerevan Hood logo') &&
      hood.ru.ogImageAlt.startsWith('Титульный экран') &&
      [yerkir, hood].every((seo) => seo.en.ogImageAlt.length <= 200 && seo.ru.ogImageAlt.length <= 200),
  )
  check(
    'the titles and descriptions stay as they were',
    yerkir.en.title === 'work/yerkir' && yerkir.ru.description === 'По-русски.' && hood.en.description === 'In English.',
  )
  check('Proof, with no screenshot, keeps the drawn card', !('ogImage' in (await seoOf('work/proof')).en))
  const norav = await seoOf('work/norav')
  check('an image the owner chose is kept', norav.en.ogImage === '/og/mine.png' && !('ogImage' in norav.ru), JSON.stringify(norav))

  await db.exec(file)
  check('a second run changes nothing', JSON.stringify(await seoOf('work/yerkir')) === JSON.stringify(yerkir))

  // A page with only an English listing gets no half-written Russian one.
  await setPage('work/yerkir', { en: { title: 'work/yerkir' } })
  await db.exec(file)
  check('a page without both listings is left alone', JSON.stringify(await seoOf('work/yerkir')) === JSON.stringify({ en: { title: 'work/yerkir' } }))

  for (const slug of slugs) {
    if (before[slug]) await db.query(`update pages set seo = $2::jsonb where slug = $1`, [slug, JSON.stringify(before[slug])])
    else await db.query(`update pages set deleted_at = now() where slug = $1`, [slug])
  }
}

// ---------------------------------------------------------------------------
// 0074: About's portrait is the card with two photos
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0074_about_portrait_is_the_reveal_card.sql'), 'utf8')
  const {
    rows: [page],
  } = await db.query(`insert into pages (slug, status) values ('about-0074', 'published') returning id`)
  const add = async (settings) =>
    (
      await db.query(`insert into blocks (page_id, type, position, settings) values ($1, 'about', 100, $2::jsonb) returning id`, [
        page.id,
        JSON.stringify(settings),
      ])
    ).rows[0].id
  const old = await add({ photo: '/assets/img/norayr-avetisyan.webp', cvHref: '/cv', showStatusBadge: true })
  const chosen = await add({ photo: '/assets/img/mine.webp' })
  const block = async (id) => (await db.query(`select settings, version from blocks where id = $1`, [id])).rows[0]
  const before = await block(old)

  await db.exec(file)
  const after = await block(old)
  check(
    "About's old photo becomes the card's clean one, and its other settings stay",
    after.settings.photo === '/assets/img/portrait-normal-v1.webp' && after.settings.cvHref === '/cv' && after.settings.showStatusBadge === true,
    JSON.stringify(after.settings),
  )
  check('the changed block moves to its next version', after.version === before.version + 1)
  check('a photo the owner chose is kept', (await block(chosen)).settings.photo === '/assets/img/mine.webp')

  await db.exec(file)
  check('a second run changes nothing', (await block(old)).version === after.version)

  await db.query(`update blocks set deleted_at = now() where page_id = $1`, [page.id])
  await db.query(`update pages set deleted_at = now() where id = $1`, [page.id])
}

// ---------------------------------------------------------------------------
// 0075: The home page hides its four claims
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0075_home_hides_the_claims_that_lead_to_about.sql'), 'utf8')
  const pageId = async (slug) =>
    (await db.query(`select id from pages where slug = $1 and deleted_at is null`, [slug])).rows[0]?.id ??
    (await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])).rows[0].id
  const home = await pageId('home')
  const elsewhere = (await db.query(`insert into pages (slug, status) values ('work-0075', 'published') returning id`)).rows[0].id
  const add = async (page, type) =>
    (await db.query(`insert into blocks (page_id, type, position, settings) values ($1, $2, 900, '{}'::jsonb) returning id`, [page, type])).rows[0].id
  const claims = await add(home, 'impact_strip')
  const neighbour = await add(home, 'capabilities')
  const otherClaims = await add(elsewhere, 'impact_strip')
  const trashed = await add(home, 'impact_strip')
  await db.query(`update blocks set deleted_at = now() where id = $1`, [trashed])
  const block = async (id) => (await db.query(`select is_visible, version, deleted_at from blocks where id = $1`, [id])).rows[0]
  const before = await block(claims)

  await db.exec(file)
  const after = await block(claims)
  check("the home page's claims are hidden, and kept", after.is_visible === false && after.deleted_at === null)
  check('the hidden block moves to its next version', after.version === before.version + 1)
  check('the sections beside it stay visible', (await block(neighbour)).is_visible === true)
  check("another page's claims stay visible", (await block(otherClaims)).is_visible === true)
  check('claims already in the Trash are left as they are', (await block(trashed)).is_visible === true)

  await db.exec(file)
  check('a second run changes nothing', (await block(claims)).version === after.version)

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [[claims, neighbour, otherClaims, trashed]])
  await db.query(`update pages set deleted_at = now() where id = $1`, [elsewhere])
}

// ---------------------------------------------------------------------------
// 0076: Nothing on the site links to /work/proof
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0076_nothing_links_to_the_proof_page.sql'), 'utf8')
  const pageId = async (slug) =>
    (await db.query(`select id from pages where slug = $1 and deleted_at is null`, [slug])).rows[0]?.id ??
    (await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])).rows[0].id
  const add = async (slug, type, content) => {
    const { rows } = await db.query(`insert into blocks (page_id, type, position) values ($1, $2, 900) returning id`, [await pageId(slug), type])
    await db.query(`insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2::jsonb, 'ready')`, [
      rows[0].id,
      JSON.stringify(content),
    ])
    return rows[0].id
  }
  const block = async (id) =>
    (await db.query(`select b.version, t.content from blocks b join block_translations t on t.block_id = b.id where b.id = $1`, [id])).rows[0]
  const grid = await add('about', 'bento_grid', {
    title: 'At a glance.',
    tiles: [{ title: 'Contact', href: '/contact' }, { title: 'Proof', value: '1', href: '/work/proof' }, { title: 'BSc', href: '' }],
  })
  const list = await add('work', 'work_index', {
    title: 'Products',
    items: [{ page: 'work/yerkir', image: '/a.webp' }, { page: 'work/proof' }, { page: 'work/norav' }],
  })
  const untouched = await add('work', 'work_index', { items: [{ page: 'work/norav' }] })
  const before = { grid: await block(grid), list: await block(list), untouched: await block(untouched) }

  await db.exec(file)
  const after = { grid: await block(grid), list: await block(list), untouched: await block(untouched) }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  check(
    'the Proof tile loses its link and keeps its words, its place and its neighbours',
    same(after.grid.content.tiles.map((tile) => [tile.title, tile.href]), [['Contact', '/contact'], ['Proof', ''], ['BSc', '']]) &&
      after.grid.content.tiles[1].value === '1' &&
      after.grid.content.title === 'At a glance.',
    JSON.stringify(after.grid.content),
  )
  check(
    'the Proof row goes, and the others keep their order and pictures',
    same(after.list.content.items.map((item) => item.page), ['work/yerkir', 'work/norav']) &&
      after.list.content.items[0].image === '/a.webp' &&
      after.list.content.title === 'Products',
    JSON.stringify(after.list.content),
  )
  check(
    'both sections move to their next version, and a list without the page stays as it is',
    after.grid.version === before.grid.version + 1 &&
      after.list.version === before.list.version + 1 &&
      same(after.untouched, before.untouched),
  )

  await db.exec(file)
  check('a second run changes nothing', same(await block(grid), after.grid) && same(await block(list), after.list))

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [[grid, list, untouched]])
}

// ---------------------------------------------------------------------------
// 0077: the Yerkir case shows the new CRM and the redesign
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0077_yerkir_shows_the_new_crm_and_the_redesign.sql'), 'utf8')
  const pageId = async (slug) =>
    (await db.query(`select id from pages where slug = $1 and deleted_at is null`, [slug])).rows[0]?.id ??
    (await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])).rows[0].id
  const add = async (slug, figures) => {
    const { rows } = await db.query(`insert into blocks (page_id, type, position) values ($1, 'case_study', 901) returning id`, [await pageId(slug)])
    for (const locale of ['en', 'ru']) {
      await db.query(`insert into block_translations (block_id, locale, content, status) values ($1, $2, $3::jsonb, 'ready')`, [
        rows[0].id,
        locale,
        JSON.stringify({ title: `Case ${locale}`, figures }),
      ])
    }
    return rows[0].id
  }
  const read = async (id) => {
    const { rows } = await db.query(
      `select b.version, t.locale, t.content from blocks b join block_translations t on t.block_id = b.id where b.id = $1 order by t.locale`,
      [id],
    )
    return { version: rows[0].version, en: rows[0].content, ru: rows[1].content }
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const first = { image: '/assets/case-studies/yerkir/home-desktop-v1.webp', caption: 'kept' }
  // Six, as production has: with the new four, the ten the block's schema takes.
  const yerkir = await add('work/yerkir', Array.from({ length: 6 }, () => first))
  const other = await add('work/norav', [first])
  const before = { yerkir: await read(yerkir), other: await read(other) }

  await db.exec(file)
  const after = { yerkir: await read(yerkir), other: await read(other) }
  const added = ['redesign-home-desktop', 'redesign-home-phone', 'crm-list-desktop', 'crm-list-phone'].map(
    (name) => `/assets/case-studies/yerkir/${name}-v1.webp`,
  )
  check(
    'both languages get the two new pairs after the figures they had',
    ['en', 'ru'].every(
      (locale) =>
        same(after.yerkir[locale].figures.slice(0, 6), before.yerkir[locale].figures) &&
        same(after.yerkir[locale].figures.slice(6).map((figure) => figure.image), added) &&
        same(after.yerkir[locale].figures.slice(6).map((figure) => figure.portrait), [false, true, false, true]) &&
        after.yerkir[locale].title === `Case ${locale}`,
    ),
    JSON.stringify(after.yerkir),
  )
  check(
    'each language has its own words, and every new picture is described',
    /[а-я]/i.test(after.yerkir.ru.figures[6].caption) &&
      !/[а-я]/i.test(after.yerkir.en.figures[6].caption) &&
      [...after.yerkir.en.figures.slice(6), ...after.yerkir.ru.figures.slice(6)].every((figure) => figure.alt.length > 0),
  )
  check(
    'the case moves to its next version, and another case stays as it is',
    after.yerkir.version === before.yerkir.version + 1 && same(after.other, before.other),
  )

  await db.exec(file)
  check('a second run adds nothing', same(await read(yerkir), after.yerkir))

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [[yerkir, other]])
}

// ---------------------------------------------------------------------------
// 0078: Yerkir shows only the new design
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0078_yerkir_shows_only_the_new_design.sql'), 'utf8')
  const pageId = async (slug) =>
    (await db.query(`select id from pages where slug = $1 and deleted_at is null`, [slug])).rows[0]?.id ??
    (await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])).rows[0].id
  // As production has it: Russian holds the words and leaves the pictures to English.
  const add = async (slug, type, content, ru = content) => {
    const { rows } = await db.query(`insert into blocks (page_id, type, position) values ($1, $2, 902) returning id`, [await pageId(slug), type])
    for (const locale of ['en', 'ru']) {
      await db.query(`insert into block_translations (block_id, locale, content, status) values ($1, $2, $3::jsonb, 'ready')`, [
        rows[0].id,
        locale,
        JSON.stringify(locale === 'ru' ? ru : content),
      ])
    }
    return rows[0].id
  }
  const read = async (id) => {
    const { rows } = await db.query(
      `select b.version, t.locale, t.content from blocks b join block_translations t on t.block_id = b.id where b.id = $1 order by t.locale`,
      [id],
    )
    return { version: rows[0].version, en: rows[0].content, ru: rows[1].content }
  }
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const picture = (name) => `/assets/case-studies/yerkir/${name}-v1.webp`
  const figures = (names) => names.map((name) => ({ image: picture(name), caption: name }))
  const words = (names) => names.map((name) => ({ image: '', caption: `${name} по-русски` }))
  const OLD = ['home-desktop', 'home-phone', 'search-desktop', 'search-phone', 'estate-desktop', 'estate-phone']
  const NEW = ['redesign-home-desktop', 'redesign-home-phone', 'crm-list-desktop', 'crm-list-phone']
  const elsewhere = '/assets/case-studies/norav/editor-desktop-v1.webp'

  const ids = {
    yerkir: await add('work/yerkir', 'case_study', { title: 'Case', figures: figures([...OLD, ...NEW]) }, { title: 'Case', figures: [...words(OLD), ...figures(NEW)] }),
    // A case with only the old pictures would be left with none.
    onlyOld: await add('work/yerkir', 'case_study', { title: 'Case', figures: figures(OLD) }),
    home: await add('home', 'work_index', { items: [{ page: 'work/yerkir', image: picture('estate-desktop') }, { page: 'work/norav', image: elsewhere }] }),
    list: await add('work', 'work_index', { items: [{ page: 'work/yerkir', image: picture('estate-desktop') }] }),
    gallery: await add(
      'work',
      'gallery',
      {
        images: [
          { alt: 'Search', href: '/work/yerkir', image: picture('search-desktop'), caption: 'Search' },
          { alt: 'Editor', href: '/work/norav', image: elsewhere, caption: 'Editor' },
        ],
      },
      { images: [{ alt: 'Поиск', image: '', caption: 'Поиск' }, { alt: 'Редактор', image: '', caption: 'Редактор' }] },
    ),
  }
  const readAll = async () => Object.fromEntries(await Promise.all(Object.entries(ids).map(async ([key, id]) => [key, await read(id)])))
  const before = await readAll()
  await db.exec(file)
  const after = await readAll()
  const both = (test) => ['en', 'ru'].every(test)

  check(
    'the case keeps its new pictures in order, with their words',
    both((locale) => same(after.yerkir[locale].figures, figures(NEW)) && after.yerkir[locale].title === 'Case') &&
      after.yerkir.version === before.yerkir.version + 1,
    JSON.stringify(after.yerkir),
  )
  check('a case with nothing new to show keeps what it has', same(after.onlyOld, before.onlyOld))
  check(
    "Yerkir's cards show the new home page, and another case's card stays as it is",
    both(
      (locale) =>
        same(after.home[locale].items, [{ page: 'work/yerkir', image: picture('redesign-home-desktop') }, { page: 'work/norav', image: elsewhere }]) &&
        after.list[locale].items[0].image === picture('redesign-home-desktop'),
    ),
    JSON.stringify(after.home),
  )
  check(
    "the gallery's picture changes with its words, each language its own, and keeps its link",
    after.gallery.en.images[0].image === picture('redesign-home-desktop') &&
      after.gallery.en.images[0].href === '/work/yerkir' &&
      both((locale) => same(after.gallery[locale].images[1], before.gallery[locale].images[1])) &&
      after.gallery.ru.images[0].image === '' &&
      after.gallery.ru.images[0].caption.startsWith('Yerkir Real Estate. Новая главная') &&
      !/[а-я]/i.test(after.gallery.en.images[0].caption),
    JSON.stringify(after.gallery),
  )

  await db.exec(file)
  check('a second run changes nothing', same(await readAll(), after))

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [Object.values(ids)])
}

// ---------------------------------------------------------------------------
// 0079: no gallery on Work, and no videos
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0079_no_gallery_and_no_videos.sql'), 'utf8')
  const pageId = async (slug) =>
    (await db.query(`select id from pages where slug = $1 and deleted_at is null`, [slug])).rows[0]?.id ??
    (await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])).rows[0].id
  // As production has it: Russian holds the words and leaves the files to English.
  const add = async (slug, type, en, ru) => {
    const { rows } = await db.query(`insert into blocks (page_id, type, position) values ($1, $2, 903) returning id`, [await pageId(slug), type])
    for (const [locale, content] of Object.entries({ en, ru })) {
      await db.query(`insert into block_translations (block_id, locale, content, status) values ($1, $2, $3::jsonb, 'ready')`, [
        rows[0].id,
        locale,
        JSON.stringify(content),
      ])
    }
    return rows[0].id
  }
  const read = async (id) => {
    const { rows } = await db.query(
      `select b.version, b.deleted_at, t.content from blocks b join block_translations t on t.block_id = b.id where b.id = $1 order by t.locale`,
      [id],
    )
    return { version: rows[0].version, deleted: rows[0].deleted_at !== null, en: rows[0].content, ru: rows[1].content }
  }
  const names = (content) => content.figures.map((figure) => figure.caption)
  const still = (name) => ({ image: `/${name}.webp`, video: '', caption: name })
  const clip = (name) => ({ image: `/${name}.webp`, video: `/${name}.mp4`, caption: name })
  const words = (...list) => list.map((name) => ({ image: '', caption: `${name} ru` }))
  const pictures = [{ image: '/a.webp', alt: 'A', caption: 'A' }]

  const ids = {
    gallery: await add('work', 'gallery', { title: 'Screens', images: pictures }, { title: 'Экраны', images: pictures }),
    elsewhere: await add('home', 'gallery', { title: 'Screens', images: pictures }, { title: 'Экраны', images: pictures }),
    clips: await add(
      'work/nova-prism',
      'case_study',
      { title: 'Case', figures: [still('one'), clip('two'), still('three'), clip('four')] },
      { title: 'Кейс', figures: words('one', 'two', 'three', 'four') },
    ),
    stills: await add('work/norav', 'case_study', { title: 'Case', figures: [still('one')] }, { title: 'Кейс', figures: words('one') }),
    noFigures: await add('work/norav', 'case_study', { title: 'Case' }, { title: 'Кейс' }),
    trashed: await add('work/norav', 'case_study', { title: 'Case', figures: [clip('one'), still('two')] }, { title: 'Кейс', figures: words('one', 'two') }),
  }
  const readAll = async () => Object.fromEntries(await Promise.all(Object.entries(ids).map(async ([key, id]) => [key, await read(id)])))
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  await db.query(`update blocks set deleted_at = now() where id = $1`, [ids.trashed])
  const before = await readAll()
  await db.exec(file)
  const after = await readAll()

  check('the gallery leaves Work for the Trash with its content, and stays on another page', after.gallery.deleted && same(after.gallery.en, before.gallery.en) && same(after.elsewhere, before.elsewhere))
  check(
    'a case study loses its videos in both languages, at the same places',
    same(names(after.clips.en), ['one', 'three']) &&
      same(names(after.clips.ru), ['one ru', 'three ru']) &&
      after.clips.ru.title === 'Кейс' &&
      after.clips.version === before.clips.version + 1,
    JSON.stringify(after.clips),
  )
  check('so does one in the Trash, which stays there', after.trashed.deleted && same(names(after.trashed.en), ['two']) && same(names(after.trashed.ru), ['two ru']))
  check('a case study with no video stays as it is', same(after.stills, before.stills) && same(after.noFigures, before.noFigures))
  const { rows: left } = await db.query(
    `select 1 from block_translations t join blocks b on b.id = t.block_id
      where b.type = 'case_study' and jsonb_path_exists(t.content, '$.figures[*].video ? (@ != "")')`,
  )
  check('no case study names a video any more', left.length === 0)

  await db.exec(file)
  check('a second run changes nothing', same(await readAll(), after))

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [Object.values(ids)])
}

// ---------------------------------------------------------------------------
// 0080: every job says its format, and no title says Senior
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0080_every_job_says_its_format.sql'), 'utf8')
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const pageId = async (slug) =>
    (await db.query(`select id from pages where slug = $1 and deleted_at is null`, [slug])).rows[0]?.id ??
    (await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])).rows[0].id
  const addBlock = async (slug, type, anchor, en, ru) => {
    const { rows } = await db.query(`insert into blocks (page_id, type, anchor_id, position) values ($1, $2, $3, 904) returning id`, [
      await pageId(slug),
      type,
      anchor,
    ])
    for (const [locale, content] of Object.entries({ en, ru })) {
      await db.query(`insert into block_translations (block_id, locale, content, status) values ($1, $2, $3::jsonb, 'ready')`, [
        rows[0].id,
        locale,
        JSON.stringify(content),
      ])
    }
    return rows[0].id
  }
  const readBlock = async (id) => {
    const { rows } = await db.query(
      `select b.version, t.content from blocks b join block_translations t on t.block_id = b.id where b.id = $1 order by t.locale`,
      [id],
    )
    return { version: rows[0].version, en: rows[0].content, ru: rows[1].content }
  }
  const jobs = async () =>
    (
      await db.query(
        `select e.slug, e.version, e.data, jsonb_object_agg(t.locale, t.data) as words
           from entries e join entry_translations t on t.entry_id = e.id
          where e.collection = 'experience' and e.deleted_at is null
          group by e.id order by e.position, e.created_at`,
      )
    ).rows
  const profile = async () => (await db.query(`select value from settings where key = 'profile'`)).rows[0]?.value

  // The timeline as production has it, in place of the rows earlier blocks left.
  const { rows: kept } = await db.query(`select id from entries where collection = 'experience' and deleted_at is null`)
  await db.query(`update entries set deleted_at = now() where id = any($1::uuid[])`, [kept.map((row) => row.id)])
  const { rows: renamed } = await db.query(`select id, slug from entries where collection = 'experience'`)
  for (const row of renamed) await db.query(`update entries set slug = $2 where id = $1`, [row.id, `${row.slug}-before-0080`])
  const row = (type, role, extra = {}) => ({ type, role, company: 'Company', period: '', description: 'Long.', achievements: [{ text: 'Did it' }], ...extra })
  const addJob = async (slug, position, en, ru, dates = {}) => {
    const { rows } = await db.query(
      `insert into entries (collection, slug, position, is_visible, data) values ('experience', $1, $2, true, $3::jsonb) returning id`,
      [slug, position, JSON.stringify({ stack: [{ name: 'React' }], image: '', ...dates })],
    )
    for (const [locale, data] of Object.entries({ en, ru })) {
      await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, $2, $3::jsonb, 'ready')`, [
        rows[0].id,
        locale,
        JSON.stringify(data),
      ])
    }
  }
  await addJob('fendr', 1000, row('Yerevan', 'Frontend Engineer'), row('Ереван', 'Frontend Engineer'))
  await addJob('proof-app', 2000, row('Remote', 'Founder'), row('Удалённо', 'Founder'))
  await addJob('yerkir', 3000, row('Contract', 'Full-stack and DevOps Engineer'), row('Контракт', 'Full-stack and DevOps Engineer'), { start: '2024-12' })
  await addJob('vizogen', 3500, row('Contract, remote', 'Lead'), row('Контракт, удалённо', 'Lead'))
  await addJob('mts-web-services', 3600, row('Remote', 'Core Frontend Engineer'), row('Удалённо', 'Core Frontend Engineer'))
  await addJob('appfox', 4000, row('Contract, remote', 'Senior Frontend Engineer'), row('Контракт, удалённо', 'Senior Frontend Engineer'))
  await addJob('tirsoft', 5000, row('Yerevan', 'Frontend Developer'), row('Ереван', 'Frontend Developer'))

  const oldProfile = await profile()
  const fact = (company, type) => ({ company, type, role: 'Engineer', dates: '', highlights: [{ text: 'Did it' }] })
  const published = {
    headline: 'Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js',
    jobTitle: 'Senior Fullstack Engineer',
    roles: [fact('Fendr (via TIRSoft LLC)', 'Yerevan'), fact('Proof App', 'Remote'), fact('Yerkir Real Estate', 'Contract'), fact('Appfox', 'Contract, remote')],
    projects: [
      { name: 'Nova Prism', summary: 'A platform.' },
      { name: 'norav.dev', summary: 'This site.' },
    ],
  }
  await db.query(`insert into settings (key, value) values ('profile', $1::jsonb) on conflict (key) do update set value = excluded.value`, [
    JSON.stringify(published),
  ])

  const ids = {
    hero: await addBlock(
      'home',
      'hero',
      null,
      { eyebrow: 'Norayr Avetisyan · Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js', sub: 'Kept.' },
      { eyebrow: 'Норайр Аветисян · Senior Fullstack Engineer: TypeScript, React, Next.js, Node.js', sub: 'На месте.' },
    ),
    study: await addBlock('work/norav', 'case_study', null, { title: 'norav.dev', figures: [{ image: '/assets/case-studies/norav/home-desktop-v1.webp' }] }, { title: 'norav.dev', figures: [{ caption: 'Главная' }] }),
    numbers: await addBlock(
      'work',
      'metrics',
      'in-numbers',
      { title: 'Numbers', items: [{ value: '40+', label: 'tables', source: 'Proof App' }] },
      { title: 'Цифры', items: [{ value: '40+', label: 'таблиц Postgres с row-level security', source: 'Proof App' }] },
    ),
    written: await addBlock('work/yerkir', 'case_study', null, { title: 'Yerkir', format: 'Edited' }, { title: 'Yerkir', format: 'Своё' }),
    tiles: await addBlock(
      'about',
      'bento_grid',
      null,
      { tiles: [{ title: 'product built alone, to a closed beta', value: '1' }, { title: 'Computer Science', value: '1' }] },
      { tiles: [{ title: 'продукт, сделанный в одиночку, до закрытой беты' }, { title: 'Компьютерные науки' }] },
    ),
    intro: await addBlock('work', 'projects_intro', 'work-intro', { title: 'Edited since.' }, { title: 'Изменено.' }),
    other: await addBlock('contact', 'hero', null, { eyebrow: 'Nothing to change' }, { eyebrow: 'Без изменений' }),
  }
  const { rows: listing } = await db.query(`select id, seo from pages where id = $1`, [await pageId('contact')])
  await db.query(`update pages set seo = $2::jsonb where id = $1`, [
    await pageId('contact'),
    JSON.stringify({ en: { title: 'Hire a senior fullstack engineer' }, ru: { title: 'Нанять senior fullstack-инженера' } }),
  ])
  const readAll = async () => ({
    blocks: Object.fromEntries(await Promise.all(Object.entries(ids).map(async ([key, id]) => [key, await readBlock(id)]))),
    jobs: await jobs(),
    profile: await profile(),
    seo: (await db.query(`select seo from pages where id = $1`, [await pageId('contact')])).rows[0].seo,
  })

  const before = await readAll()
  await db.exec(file)
  const after = await readAll()

  check(
    'the headline drops Senior and leads with the stack, in each language',
    after.blocks.hero.en.eyebrow === 'Norayr Avetisyan · Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows' &&
      after.blocks.hero.ru.eyebrow === 'Норайр Аветисян · Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI-воркфлоу' &&
      after.blocks.hero.ru.sub === 'На месте.' &&
      after.blocks.hero.version === before.blocks.hero.version + 1,
    JSON.stringify(after.blocks.hero),
  )
  check('so does a listing', same(after.seo, { en: { title: 'Hire a fullstack engineer' }, ru: { title: 'Нанять fullstack-инженера' } }), JSON.stringify(after.seo))
  check(
    'a case study says what it is, and one that already does keeps its words',
    after.blocks.study.en.format === 'Personal project' && after.blocks.study.ru.format === 'Личный проект' && same(after.blocks.written, before.blocks.written),
  )
  check(
    "the norav.dev case shows today's home page, and Russian still leaves the file to English",
    after.blocks.study.en.figures[0].image === '/assets/case-studies/norav/home-desktop-v2.webp' && same(after.blocks.study.ru.figures, [{ caption: 'Главная' }]),
  )
  check(
    'the numbers on Work leave Proof App, row for row in both languages',
    after.blocks.numbers.en.title === 'Numbers' &&
      after.blocks.numbers.en.items.length === 6 &&
      same(after.blocks.numbers.en.items.map((item) => [item.value, item.source]), after.blocks.numbers.ru.items.map((item) => [item.value, item.source])) &&
      !JSON.stringify(after.blocks.numbers).includes('Proof App'),
    JSON.stringify(after.blocks.numbers),
  )
  check('a section edited since, or with nothing to change, stays as it is', same(after.blocks.intro, before.blocks.intro) && same(after.blocks.other, before.blocks.other))

  const bySlug = Object.fromEntries(after.jobs.map((job) => [job.slug, job]))
  check(
    'the timeline opens with the main job, then the other current ones, and the rest keep their order',
    same(after.jobs.map((job) => job.slug), ['yerkir', 'fendr', 'nova-prism', 'proof-app', 'vizogen', 'mts-web-services', 'appfox', 'tirsoft']),
    JSON.stringify(after.jobs.map((job) => job.slug)),
  )
  check(
    'each current job says its format and load in both languages',
    bySlug.yerkir.words.en.type === 'One-year contract, full-time' &&
      bySlug.yerkir.words.ru.type === 'Контракт на год, full-time' &&
      bySlug.fendr.words.en.type === '6-month contract, part-time, remote' &&
      bySlug.fendr.words.ru.type === 'Контракт на 6 месяцев, part-time, удалённо' &&
      bySlug['nova-prism'].words.en.type.startsWith('Freelance. ') &&
      bySlug['nova-prism'].words.ru.type.startsWith('Фриланс. '),
  )
  check(
    'Yerkir began in December 2025, in the words and on the axis, and the jobs beside it say their load',
    bySlug.yerkir.data.start === '2025-12' &&
      bySlug.yerkir.words.en.period === 'Dec 2025 — Present' &&
      bySlug.yerkir.words.ru.period === 'дек 2025 — сейчас' &&
      bySlug.vizogen.words.ru.type === 'Контракт, part-time, удалённо' &&
      bySlug['mts-web-services'].words.en.type === 'Full-time, remote',
    JSON.stringify(bySlug.yerkir),
  )
  check(
    "About's tile counts Nova Prism's apps, and a language that leaves the number to English still does",
    same(after.blocks.tiles.en.tiles, [{ title: 'apps in one trading platform', value: '4' }, { title: 'Computer Science', value: '1' }]) &&
      same(after.blocks.tiles.ru.tiles, [{ title: 'приложения в одной торговой платформе' }, { title: 'Компьютерные науки' }]) &&
      after.blocks.tiles.version === before.blocks.tiles.version + 1,
    JSON.stringify(after.blocks.tiles),
  )
  check(
    'Proof App is one line, with no list and no tools',
    ['en', 'ru'].every((lang) => same(bySlug['proof-app'].words[lang].achievements, [])) &&
      same(bySlug['proof-app'].data.stack, []) &&
      bySlug['proof-app'].words.ru.description === 'Основатель и единственный инженер, довёл до закрытой беты. Проект на паузе.',
  )
  check('a past role loses Senior and nothing else', bySlug.appfox.words.en.role === 'Frontend Engineer' && bySlug.appfox.words.en.type === 'Contract, remote')
  check('a role with nothing to change keeps its version', bySlug.tirsoft.version === before.jobs.find((job) => job.slug === 'tirsoft').version)
  check(
    'the profile lists the same jobs in the same order, and Nova Prism once',
    same(after.profile.roles.map((role) => role.company), ['Yerkir Real Estate', 'Fendr (via TIRSoft LLC)', 'Nova Prism', 'Proof App', 'Appfox']) &&
      same(after.profile.projects, [{ name: 'norav.dev', summary: 'Personal project. This site.' }]) &&
      after.profile.jobTitle === 'Fullstack Engineer',
    JSON.stringify(after.profile),
  )
  check('no language is left saying Senior', !/senior/i.test(JSON.stringify(after)))

  await db.exec(file)
  check('a second run changes nothing', same(await readAll(), after))

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [Object.values(ids)])
  await db.query(`update pages set seo = $2::jsonb where id = $1`, [listing[0].id, JSON.stringify(listing[0].seo)])
  await db.query(`delete from entries where collection = 'experience' and deleted_at is null`)
  for (const old of renamed) await db.query(`update entries set slug = $2 where id = $1`, [old.id, old.slug])
  await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((entry) => entry.id)])
  if (oldProfile) await db.query(`update settings set value = $1::jsonb where key = 'profile'`, [JSON.stringify(oldProfile)])
  else await db.query(`delete from settings where key = 'profile'`)
}

// ---------------------------------------------------------------------------
// 0081: what people I've worked with say
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0081_what_people_i_worked_with_say.sql'), 'utf8')
  const homeId =
    (await db.query(`select id from pages where slug = 'home' and deleted_at is null`)).rows[0]?.id ??
    (await db.query(`insert into pages (slug, status) values ('home', 'published') returning id`)).rows[0].id

  // Home as production has it: the jobs, then the contact block, and nothing earlier tests left.
  const { rows: kept } = await db.query(`select id from blocks where page_id = $1 and deleted_at is null`, [homeId])
  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [kept.map((row) => row.id)])
  const quotesAtHome = async () =>
    (
      await db.query(
        `select b.id, b.position, b.anchor_id, b.is_visible, jsonb_object_agg(t.locale, t.content) as words
           from blocks b join block_translations t on t.block_id = b.id
          where b.page_id = $1 and b.type = 'testimonials' and b.deleted_at is null
          group by b.id`,
        [homeId],
      )
    ).rows

  await db.exec(file)
  check('a home page with no jobs on it gets no quotes', (await quotesAtHome()).length === 0)

  const { rows: around } = await db.query(
    `insert into blocks (page_id, type, position) values ($1, 'experience', 5000), ($1, 'contact_cta', 6000) returning id`,
    [homeId],
  )
  await db.exec(file)
  const placed = await quotesAtHome()
  const { en, ru } = placed[0]?.words ?? {}
  check(
    'the quotes stand once on home, between the jobs and the contact block',
    placed.length === 1 && Number(placed[0].position) === 5500 && placed[0].anchor_id === 'testimonials' && placed[0].is_visible,
    JSON.stringify(placed[0]?.position),
  )
  check(
    'both languages have the two quotes in one order, each with its topic',
    en?.quotes.map((quote) => quote.tag).join() === 'Quality,Discipline' &&
      ru?.quotes.map((quote) => quote.tag).join() === 'Качество,Дисциплина' &&
      [...en.quotes, ...ru.quotes].every((quote) => quote.quote.length > 0 && quote.quote.length <= 400),
  )
  check(
    'a name, a company and a profile are kept once, in English',
    ru?.quotes.every((quote) => !('author' in quote) && !('company' in quote) && !('linkedin' in quote)),
  )
  check(
    'each quote is signed: a name, a role and a profile, so the site shows them both',
    en?.quotes.every((quote) => quote.author && quote.role && quote.linkedin) && ru?.quotes.every((quote) => quote.role),
  )

  await db.exec(file)
  check('a second run adds nothing', JSON.stringify(await quotesAtHome()) === JSON.stringify(placed))

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [[...around, ...placed].map((row) => row.id)])
  await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [kept.map((row) => row.id)])
}

// ---------------------------------------------------------------------------
// 0082: Vehicle Showroom, CELLFORGE and Voice Booth have pages
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0082_three_more_projects_in_the_lab.sql'), 'utf8')
  const COPY = {
    showroom: {
      title: 'Vehicle Showroom',
      line: 'Where does a part sit in a machine, and what has to come off to reach it? Press Battery: the truck opens, shows it, and lists what to take off first.',
    },
    cellforge: {
      title: 'CELLFORGE',
      line: 'How do molecules gather into droplets with no wall around them? Move one slider: a million simulated molecules form droplets, and dissolve when the pull is zero. It runs on your GPU.',
    },
    'voice-booth': {
      title: 'Voice Booth',
      line: 'A voice note recorded in a noisy room is hard to listen to. Record one or choose a file and hear it cleaned, before and after at the same loudness. Nothing is uploaded.',
    },
  }
  const NEW = Object.keys(COPY)
  const { rows: heroes } = await db.query(`select id from blocks where type = 'hero' and deleted_at is null`)
  let hero = null
  if (heroes.length === 0) {
    const {
      rows: [home],
    } = await db.query(
      `insert into pages (slug, status) values ('home', 'published')
       on conflict (slug) do update set status = 'published' returning id`,
    )
    hero = (await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100) returning id`, [home.id])).rows[0].id
  }
  // The collection as version 69 has it around these rows, in place of whatever the replays above left.
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and deleted_at is null returning id`,
  )
  const clearNew = async () => {
    await db.query(`delete from pages where slug = any($1::text[])`, [NEW.map((slug) => `lab/${slug}`)])
    await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  }
  await clearNew()
  const { rows: around } = await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', n.grp)
       from (values ('hands-free', 7800, 'projects'), ('arcade', 8500, 'games')) as n(slug, position, grp)
     returning id`,
  )

  const order = async () => {
    const { rows } = await db.query(`select slug from entries where collection = 'lab' and deleted_at is null order by position`)
    return rows.map((row) => row.slug)
  }
  const rows = async () => {
    const { rows } = await db.query(
      `select e.slug, e.position, e.is_visible, e.version, e.data, t.locale, t.data as copy, t.status
         from entries e
         left join entry_translations t on t.entry_id = e.id
        where e.collection = 'lab' and e.deleted_at is null and e.slug = any($1::text[])
        order by e.position, t.locale`,
      [NEW],
    )
    return rows
  }
  const pages = async () => {
    const { rows } = await db.query(
      `select p.slug, p.status, p.seo, b.type, b.settings, b.is_visible, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = any($1::text[]) and p.deleted_at is null
        order by p.slug, t.locale`,
      [NEW.map((slug) => `lab/${slug}`)],
    )
    return rows
  }

  await db.exec(file)
  const after = await rows()
  check(
    "Vehicle Showroom, CELLFORGE and Voice Booth join the collection with the Lab catalog's names and lines, in English only",
    after.map((row) => row.slug).join() === NEW.join() &&
      after.every(
        (row) =>
          row.locale === 'en' && row.status === 'ready' && row.copy.title === COPY[row.slug].title && row.copy.line === COPY[row.slug].line,
      ),
    JSON.stringify(after),
  )
  check(
    'each leads to its page, under Projects, with its -v1 poster and no clip, after Hands-free and before Arcade',
    after.every(
      (row) =>
        row.is_visible &&
        row.data.href === `/lab/${row.slug}` &&
        row.data.group === 'projects' &&
        row.data.poster === `/assets/lab/${row.slug}-v1.webp` &&
        row.data.clip === '',
    ) && (await order()).join() === ['hands-free', ...NEW, 'arcade'].join(),
    JSON.stringify(await order()),
  )
  const made = await pages()
  check(
    'each of the three gets a published page with one lab_exhibit section naming it, and a listing of its whole name and line',
    made.length === NEW.length &&
      made.every((page) => {
        const slug = page.slug.replace('lab/', '')
        return (
          page.status === 'published' &&
          page.type === 'lab_exhibit' &&
          page.is_visible &&
          page.settings.exhibit === slug &&
          page.locale === 'en' &&
          page.content.exitLabel === 'Exit full screen' &&
          page.seo.en.title === `${COPY[slug].title} — Lab` &&
          page.seo.en.description === COPY[slug].line
        )
      }),
    JSON.stringify(made),
  )

  await db.exec(file)
  check(
    'a second run adds no row and no page',
    JSON.stringify(await rows()) === JSON.stringify(after) && JSON.stringify(await pages()) === JSON.stringify(made),
  )

  // A row someone made by hand, hidden.
  await clearNew()
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'showroom', 100, false, '{"href":"/lab/showroom","poster":"/assets/lab/showroom-chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = (await rows()).find((row) => row.slug === 'showroom')
  const pagesByHand = (await pages()).map((page) => page.slug)
  check(
    'a hidden Showroom row made by hand keeps its copy and its place and gets no page, and the other two get theirs',
    byHand.copy.title === 'A name someone wrote' &&
      Number(byHand.position) === 100 &&
      !byHand.is_visible &&
      pagesByHand.join() === 'lab/cellforge,lab/voice-booth',
    JSON.stringify([byHand, pagesByHand]),
  )

  const { rows: offHeroes } = await db.query(
    `update blocks set deleted_at = now() where type = 'hero' and deleted_at is null returning id`,
  )
  await clearNew()
  await db.exec(file)
  check(
    'a database without the site gets none of the three',
    (await rows()).length === 0 && (await pages()).length === 0,
  )
  await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [offHeroes.map((block) => block.id)])

  await clearNew()
  await db.query(`delete from entries where id = any($1::uuid[])`, [around.map((entry) => entry.id)])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((entry) => entry.id)])
  if (hero) await db.query(`delete from blocks where id = $1`, [hero])
}

// ---------------------------------------------------------------------------
// 0083: no tiles on Contact
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0083_contact_loses_its_three_tiles.sql'), 'utf8')
  const pageId = async (slug) =>
    (await db.query(`select id from pages where slug = $1 and deleted_at is null`, [slug])).rows[0]?.id ??
    (await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])).rows[0].id
  const add = async (slug, type, anchor) => {
    const { rows } = await db.query(
      `insert into blocks (page_id, type, position, anchor_id) values ($1, $2, 905, $3) returning id`,
      [await pageId(slug), type, anchor],
    )
    await db.query(
      `insert into block_translations (block_id, locale, content, status)
       values ($1, 'en', '{"title":"Tiles"}'::jsonb, 'ready'), ($1, 'ru', '{"title":"Плитки"}'::jsonb, 'ready')`,
      [rows[0].id],
    )
    return rows[0].id
  }

  // Any the earlier migrations placed step aside, so the anchors below are free.
  const { rows: aside } = await db.query(
    `update blocks set deleted_at = now() where type = 'bento_grid' and deleted_at is null returning id`,
  )
  const ids = {
    tiles: await add('contact', 'bento_grid', 'reach'),
    otherGrid: await add('contact', 'bento_grid', 'added-later'),
    contact: await add('contact', 'contact_cta', null),
    // The same anchor on another page, so only the page tells them apart.
    about: await add('about', 'bento_grid', 'reach'),
  }
  const read = async (id) => {
    const { rows } = await db.query(
      `select b.version, b.deleted_at, t.content from blocks b join block_translations t on t.block_id = b.id where b.id = $1 order by t.locale`,
      [id],
    )
    return { version: rows[0].version, deleted: rows[0].deleted_at !== null, content: rows.map((row) => row.content) }
  }
  const readAll = async () => Object.fromEntries(await Promise.all(Object.entries(ids).map(async ([key, id]) => [key, await read(id)])))
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const before = await readAll()

  await db.exec(file)
  const after = await readAll()
  check(
    "Contact's tiles leave for the Trash with their words in both languages",
    after.tiles.deleted && after.tiles.version === before.tiles.version + 1 && same(after.tiles.content, before.tiles.content),
    JSON.stringify(after.tiles),
  )
  check(
    "the contact block, another grid on Contact and About's grid stay as they are",
    same([after.contact, after.otherGrid, after.about], [before.contact, before.otherGrid, before.about]),
  )

  // The anchor is free again, and a section of another type takes it.
  const heir = await add('contact', 'cta_banner', 'reach')
  await db.exec(file)
  check('a second run changes nothing, and leaves a section of another type that took the anchor', same(await readAll(), after) && !(await read(heir)).deleted)

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [[...Object.values(ids), heir]])
  if (aside.length > 0) await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [aside.map((block) => block.id)])
}

// ---------------------------------------------------------------------------
// 0084: About says its facts once
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0084_about_says_its_facts_once.sql'), 'utf8')
  const pageId = async (slug) =>
    (await db.query(`select id from pages where slug = $1 and deleted_at is null`, [slug])).rows[0]?.id ??
    (await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])).rows[0].id
  const add = async (slug, type, anchor, en, ru) => {
    const { rows } = await db.query(
      `insert into blocks (page_id, type, position, anchor_id) values ($1, $2, 906, $3) returning id`,
      [await pageId(slug), type, anchor],
    )
    await db.query(
      `insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, 'ready')`,
      [rows[0].id, JSON.stringify(en), JSON.stringify(ru)],
    )
    return rows[0].id
  }
  const facts = (...values) => ({ name: 'Kept', facts: values.map((value, index) => ({ label: `Label ${index}`, value })) })
  const EN = ['Yerevan, Armenia (UTC+4)', '8+ years', 'Armenian, Russian, English', 'BSc Computer Science']
  const RU = ['Ереван, Армения (UTC+4)', '8+ лет', 'армянский, русский, английский', 'Бакалавр, Computer Science']

  // Any the earlier migrations placed step aside, so the anchors below are free.
  const { rows: aside } = await db.query(
    `update blocks set deleted_at = now() where type in ('about', 'bento_grid') and deleted_at is null returning id`,
  )
  const tiles = [{ title: 'Tiles' }, { title: 'Плитки' }]
  const ids = {
    about: await add('about', 'about', 'about', facts(...EN), facts(...RU)),
    tiles: await add('about', 'bento_grid', 'at-a-glance', ...tiles),
    // The same words or the same anchor, where something else tells them apart.
    otherPage: await add('contact', 'about', 'about-there', facts(...EN), facts(...RU)),
    otherType: await add('about', 'metrics', 'by-role-there', facts(...EN), facts(...RU)),
    otherGrid: await add('about', 'bento_grid', 'added-later', ...tiles),
    gridElsewhere: await add('contact', 'bento_grid', 'at-a-glance', ...tiles),
  }
  const read = async (id) => {
    const { rows } = await db.query(
      `select b.version, b.deleted_at, t.content from blocks b join block_translations t on t.block_id = b.id where b.id = $1 order by t.locale`,
      [id],
    )
    return { version: rows[0].version, deleted: rows[0].deleted_at !== null, content: rows.map((row) => row.content) }
  }
  const readAll = async () => Object.fromEntries(await Promise.all(Object.entries(ids).map(async ([key, id]) => [key, await read(id)])))
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const before = await readAll()

  await db.exec(file)
  const after = await readAll()
  check(
    "About's four facts say in both languages what only the tiles said",
    same(after.about.content, [
      facts(
        'Yerevan, Armenia (UTC+4). Remote, with EU and US hours overlapping',
        '8+ years, since August 2018',
        'Armenian (native), Russian (fluent), English (professional)',
        'BSc Computer Science, Armenian State University of Economics',
      ),
      facts(
        'Ереван, Армения (UTC+4). Удалённо, мои часы пересекаются с EU и US',
        '8+ лет, с августа 2018',
        'армянский (родной), русский (свободно), английский (профессионально)',
        'Бакалавр, Computer Science. Армянский государственный экономический университет',
      ),
    ]) && after.about.version === before.about.version + 1,
    JSON.stringify(after.about),
  )
  check(
    "About's tiles leave for the Trash with their words",
    after.tiles.deleted && after.tiles.version === before.tiles.version + 1 && same(after.tiles.content, before.tiles.content),
  )
  const others = ({ otherPage, otherType, otherGrid, gridElsewhere }) => [otherPage, otherType, otherGrid, gridElsewhere]
  check('the same facts and grids anywhere else stay as they are', same(others(after), others(before)))

  // A section of another type takes the free anchor.
  const heir = await add('about', 'cta_banner', 'at-a-glance', ...tiles)
  await db.exec(file)
  check('a second run changes nothing, and leaves a section of another type that took the anchor', same(await readAll(), after) && !(await read(heir)).deleted)

  // One the owner rewrote, beside one still as it was.
  await db.query(`update block_translations set content = $2::jsonb where block_id = $1 and locale = 'en'`, [
    ids.about,
    JSON.stringify(facts('Lisbon', '8+ years')),
  ])
  await db.exec(file)
  check('a fact the owner has rewritten stays', same((await read(ids.about)).content[0], facts('Lisbon', '8+ years, since August 2018')))

  await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [[...Object.values(ids), heir]])
  if (aside.length > 0) await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [aside.map((block) => block.id)])
}

// ---------------------------------------------------------------------------
// 0085: Slow Query and Lost Edits have pages
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0085_slow_query_and_lost_edits_have_pages.sql'), 'utf8')
  const COPY = {
    'slow-query': {
      title: 'Slow Query',
      line: 'Why does a list that opened at once get slow as orders pile up? Choose an index and run the same query: a real Postgres in your browser counts the rows it reads and what the index costs.',
    },
    'lost-edits': {
      title: 'Lost Edits',
      line: 'Two people edit one list and one has no signal. Send the whole list and the edits of one of them vanish. Merge the changes and they stay. Try both with the same edits.',
    },
  }
  const NEW = Object.keys(COPY)
  const { rows: heroes } = await db.query(`select id from blocks where type = 'hero' and deleted_at is null`)
  let hero = null
  if (heroes.length === 0) {
    const {
      rows: [home],
    } = await db.query(
      `insert into pages (slug, status) values ('home', 'published')
       on conflict (slug) do update set status = 'published' returning id`,
    )
    hero = (await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100) returning id`, [home.id])).rows[0].id
  }
  // The collection as version 72 has it around these rows, in place of whatever the replays above left.
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and deleted_at is null returning id`,
  )
  const clearNew = async () => {
    await db.query(`delete from pages where slug = any($1::text[])`, [NEW.map((slug) => `lab/${slug}`)])
    await db.query(`delete from entries where collection = 'lab' and slug = any($1::text[])`, [NEW])
  }
  await clearNew()
  const { rows: around } = await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', n.grp)
       from (values ('thermal', 1000, 'projects'), ('arcade', 8500, 'games')) as n(slug, position, grp)
     returning id`,
  )

  const order = async () => {
    const { rows } = await db.query(`select slug from entries where collection = 'lab' and deleted_at is null order by position`)
    return rows.map((row) => row.slug)
  }
  const rows = async () => {
    const { rows } = await db.query(
      `select e.slug, e.position, e.is_visible, e.version, e.data, t.locale, t.data as copy, t.status
         from entries e
         left join entry_translations t on t.entry_id = e.id
        where e.collection = 'lab' and e.deleted_at is null and e.slug = any($1::text[])
        order by e.position, t.locale`,
      [NEW],
    )
    return rows
  }
  const pages = async () => {
    const { rows } = await db.query(
      `select p.slug, p.status, p.seo, b.type, b.settings, b.is_visible, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = any($1::text[]) and p.deleted_at is null
        order by p.slug, t.locale`,
      [NEW.map((slug) => `lab/${slug}`)],
    )
    return rows
  }

  await db.exec(file)
  const after = await rows()
  check(
    "Slow Query and Lost Edits join the collection with the Lab catalog's names and lines, in English only",
    after.map((row) => row.slug).join() === NEW.join() &&
      after.every(
        (row) =>
          row.locale === 'en' && row.status === 'ready' && row.copy.title === COPY[row.slug].title && row.copy.line === COPY[row.slug].line,
      ),
    JSON.stringify(after),
  )
  check(
    'each leads to its page, under Projects, with its -v1 poster and no clip, first in the Lab, before Thermal',
    after.every(
      (row) =>
        row.is_visible &&
        row.data.href === `/lab/${row.slug}` &&
        row.data.group === 'projects' &&
        row.data.poster === `/assets/lab/${row.slug}-v1.webp` &&
        row.data.clip === '',
    ) && (await order()).join() === [...NEW, 'thermal', 'arcade'].join(),
    JSON.stringify(await order()),
  )
  const made = await pages()
  check(
    'each of the two gets a published page with one lab_exhibit section naming it, and a listing of its whole name and line',
    made.length === NEW.length &&
      made.every((page) => {
        const slug = page.slug.replace('lab/', '')
        return (
          page.status === 'published' &&
          page.type === 'lab_exhibit' &&
          page.is_visible &&
          page.settings.exhibit === slug &&
          page.locale === 'en' &&
          page.content.exitLabel === 'Exit full screen' &&
          page.seo.en.title === `${COPY[slug].title} — Lab` &&
          page.seo.en.description === COPY[slug].line
        )
      }),
    JSON.stringify(made),
  )

  await db.exec(file)
  check(
    'a second run adds no row and no page',
    JSON.stringify(await rows()) === JSON.stringify(after) && JSON.stringify(await pages()) === JSON.stringify(made),
  )

  // A row someone made by hand, hidden.
  await clearNew()
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'slow-query', 100, false, '{"href":"/lab/slow-query","poster":"/assets/lab/slow-query-chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = (await rows()).find((row) => row.slug === 'slow-query')
  const pagesByHand = (await pages()).map((page) => page.slug)
  check(
    'a hidden Slow Query row made by hand keeps its copy and its place and gets no page, and Lost Edits gets its own',
    byHand.copy.title === 'A name someone wrote' &&
      Number(byHand.position) === 100 &&
      !byHand.is_visible &&
      pagesByHand.join() === 'lab/lost-edits',
    JSON.stringify([byHand, pagesByHand]),
  )

  const { rows: offHeroes } = await db.query(
    `update blocks set deleted_at = now() where type = 'hero' and deleted_at is null returning id`,
  )
  await clearNew()
  await db.exec(file)
  check(
    'a database without the site gets neither',
    (await rows()).length === 0 && (await pages()).length === 0,
  )
  await db.query(`update blocks set deleted_at = null where id = any($1::uuid[])`, [offHeroes.map((block) => block.id)])

  await clearNew()
  await db.query(`delete from entries where id = any($1::uuid[])`, [around.map((entry) => entry.id)])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((entry) => entry.id)])
  if (hero) await db.query(`delete from blocks where id = $1`, [hero])
}

// ---------------------------------------------------------------------------
// 0086: six exhibits leave the Lab
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0086_six_exhibits_leave_the_lab.sql'), 'utf8')
  const GONE = ['avatar', 'axiom', 'black-hole', 'cyber-city', 'globe', 'organic-pattern']
  const STAY = ['arcade', 'voice-booth']
  const ALL = [...GONE, ...STAY]
  // The Lab as version 73 has it around these rows, in place of whatever the replays above left.
  const { rows: kept } = await db.query(
    `update entries set deleted_at = now() where collection = 'lab' and deleted_at is null returning id`,
  )
  const clearLabPages = () => db.query(`delete from pages where slug = 'lab' or slug like 'lab/%'`)
  await clearLabPages()
  const { rows: made } = await db.query(
    `insert into entries (collection, slug, position, data)
     select 'lab', slug, 1000, jsonb_build_object('href', '/lab/' || slug) from unnest($1::text[]) as slug
     returning id`,
    [ALL],
  )
  const ids = made.map((entry) => entry.id)
  await db.query(
    `with page as (
       insert into pages (slug, status) select 'lab/' || slug, 'published' from unnest($1::text[]) as slug returning id, slug
     )
     insert into blocks (page_id, type, position, settings)
     select id, 'lab_exhibit', 1000, jsonb_build_object('exhibit', substr(slug, 5)) from page`,
    [ALL],
  )
  const state = async () => {
    const { rows: entries } = await db.query(
      `select slug, deleted_at is not null as trashed, version from entries where id = any($1::uuid[]) order by slug`,
      [ids],
    )
    const { rows: pages } = await db.query(
      `select p.slug, p.deleted_at is not null as trashed, b.deleted_at is not null as section_trashed
         from pages p
         join blocks b on b.page_id = p.id
        where p.slug like 'lab/%'
        order by p.slug`,
    )
    return { entries, pages }
  }
  const slugs = (rows, trashed) =>
    rows
      .filter((row) => row.trashed === trashed)
      .map((row) => row.slug)
      .sort()
      .join()

  await db.exec(file)
  const after = await state()
  check(
    'the six pages go to the Trash with their sections on them, and the others stay',
    slugs(after.pages, true) === GONE.map((slug) => `lab/${slug}`).join() &&
      slugs(after.pages, false) === STAY.map((slug) => `lab/${slug}`).join() &&
      after.pages.every((page) => !page.section_trashed),
    JSON.stringify(after.pages),
  )
  check(
    'the six rows go to the Trash one version on, and the others stay as they were',
    slugs(after.entries, true) === GONE.join() &&
      slugs(after.entries, false) === STAY.join() &&
      after.entries.every((entry) => entry.version === (entry.trashed ? 2 : 1)),
    JSON.stringify(after.entries),
  )

  await db.exec(file)
  check('a second run of 0086 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await clearLabPages()
  await db.query(`delete from entries where id = any($1::uuid[])`, [ids])
  if (kept.length > 0) await db.query(`update entries set deleted_at = null where id = any($1::uuid[])`, [kept.map((entry) => entry.id)])
}

// ---------------------------------------------------------------------------
// 0087: the six exhibits leave the Trash
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0087_the_six_exhibits_leave_the_trash.sql'), 'utf8')
  // Rolled back at the end, so the Lab the other tests left is there again.
  await db.exec('begin')
  await db.query(`delete from pages where slug like 'lab/%'`)
  await db.query(`delete from entries where collection = 'lab'`)
  // `globe` is trashed, `axiom` was restored, and `bomber` is in the Trash for reasons of its own.
  const { rows: pages } = await db.query(
    `insert into pages (slug, status, deleted_at)
     values ('lab/globe', 'published', now()), ('lab/axiom', 'published', null), ('lab/bomber', 'published', now())
     returning id`,
  )
  const { rows: blocks } = await db.query(
    `insert into blocks (page_id, type, position) select id, 'lab_exhibit', 1000 from unnest($1::uuid[]) as id returning id`,
    [pages.map((page) => page.id)],
  )
  const { rows: entries } = await db.query(
    `insert into entries (collection, slug, position, deleted_at)
     values ('lab', 'globe', 1000, now()), ('lab', 'axiom', 1000, null), ('lab', 'bomber', 1000, now()), ('projects', 'globe', 1000, now())
     returning id`,
  )
  const pageIds = pages.map((page) => page.id)
  const blockIds = blocks.map((block) => block.id)
  const entryIds = entries.map((entry) => entry.id)
  await db.query(`insert into block_translations (block_id, locale) select id, 'ru' from unnest($1::uuid[]) as id`, [blockIds])
  await db.query(`insert into entry_translations (entry_id, locale) select id, 'ru' from unnest($1::uuid[]) as id`, [entryIds])
  await db.query(
    `insert into translation_reviews (unit_type, unit_id, locale, status)
     select 'seo', id, 'ru', 'ready' from unnest($1::text[]) as id
     union all select 'block', id, 'ru', null from unnest($2::text[]) as id
     union all select 'entry', id, 'ru', null from unnest($3::text[]) as id`,
    [pageIds, blockIds, entryIds],
  )
  const state = async () => {
    const names = async (sql, params) => (await db.query(sql, params)).rows.map((row) => row.name).join()
    const count = async (sql, params) => Number((await db.query(sql, params)).rows[0].n)
    return {
      pages: await names(`select slug as name from pages where id = any($1::uuid[]) order by slug`, [pageIds]),
      entries: await names(
        `select collection || '/' || slug as name from entries where id = any($1::uuid[]) order by name`,
        [entryIds],
      ),
      sections: await count(`select count(*) as n from blocks where id = any($1::uuid[])`, [blockIds]),
      sectionCopy: await count(`select count(*) as n from block_translations where block_id = any($1::uuid[])`, [blockIds]),
      rowCopy: await count(`select count(*) as n from entry_translations where entry_id = any($1::uuid[])`, [entryIds]),
      reviews: await count(`select count(*) as n from translation_reviews where unit_id = any($1::text[])`, [
        [...pageIds, ...blockIds, ...entryIds],
      ]),
    }
  }

  await db.exec(file)
  const after = await state()
  check(
    'a trashed page of the six is deleted with its section, and a restored one and the rest of the Trash stay',
    after.pages === 'lab/axiom,lab/bomber' && after.sections === 2 && after.sectionCopy === 2,
    JSON.stringify(after),
  )
  check(
    'a trashed row of the six is deleted with its copy, and only from the Lab',
    after.entries === 'lab/axiom,lab/bomber,projects/globe' && after.rowCopy === 3,
    JSON.stringify(after),
  )
  check('the reviews of what is deleted go, and the others stay', after.reviews === 7, JSON.stringify(after))

  await db.exec(file)
  check('a second run of 0087 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0088: the Lab takes the place of the four demos
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0088_the_lab_takes_the_place_of_the_four_demos.sql'), 'utf8')
  // Rolled back at the end, so the pages the other tests left are there again.
  await db.exec('begin')
  await db.query(`delete from pages where slug in ('home', 'work') or slug like 'demos/%'`)
  const page = async (slug, seo = {}) =>
    (await db.query(`insert into pages (slug, status, seo) values ($1, 'published', $2::jsonb) returning id`, [slug, JSON.stringify(seo)])).rows[0].id
  const add = async (pageId, type, position, anchor, en, ru, settings = {}) => {
    const { rows } = await db.query(
      `insert into blocks (page_id, type, position, anchor_id, settings) values ($1, $2, $3, $4, $5::jsonb) returning id`,
      [pageId, type, position, anchor, JSON.stringify(settings)],
    )
    await db.query(
      `insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, 'ready')`,
      [rows[0].id, JSON.stringify(en), JSON.stringify(ru)],
    )
    return rows[0].id
  }
  const DEMOS = ['demos/nexusroute', 'demos/omnigrid', 'demos/filtergraph', 'demos/merchforge']
  const list = (...pages) => ({ title: 'List', items: pages.map((slug) => ({ page: slug })) })

  const home = await page('home')
  const work = await page('work', {
    en: { title: 'Work', description: 'Case studies of products I built end to end, and four live demos you can run in the browser.' },
    ru: { title: 'Работы', description: 'Кейсы продуктов, которые я сделал от начала до конца, и четыре живых демо, которые работают в браузере.' },
  })
  for (const slug of [...DEMOS, 'demos/another']) await add(await page(slug), 'proof', 1000, null, {}, {})
  const ids = {
    homeList: await add(
      home, 'work_index', 3000, 'case-studies',
      { ...list('work/yerkir'), linkLabel: 'Four demos you can run in the browser', linkHref: '/work#demos' },
      { title: 'Список', linkLabel: 'Четыре демо, которые работают прямо в браузере' },
    ),
    next: await add(home, 'capabilities', 4000, 'what-i-do', { title: 'What I do.' }, { title: 'Что я делаю.' }),
    intro: await add(
      work, 'projects_intro', 1000, 'work-intro',
      { title: 'Four projects, four demos.', body: 'Client work first. The demos run in your browser, on sample data.', linkLabel: 'Four demos' },
      { title: 'Четыре проекта, четыре демо.', body: 'Сначала коммерческие. Демо работают в браузере, на тестовых данных.', linkLabel: 'Четыре демо' },
      { image: '/kept.webp', linkHref: '/work#demos' },
    ),
    // Russian without a title or a line of its own: English shows there, and must go on showing.
    bare: await add(work, 'projects_intro', 1500, 'bare', { title: 'Mine', body: 'Kept.', linkLabel: 'Demos' }, { linkLabel: 'Демо' }, { linkHref: '/work#demos' }),
    cases: await add(work, 'work_index', 2000, 'case-studies', list('work/yerkir'), {}),
    // A list that also holds something else is not the list of the four.
    mixed: await add(work, 'work_index', 4000, 'mixed', list('demos/omnigrid', 'work/yerkir'), {}),
    demos: await add(work, 'work_index', 5000, 'demos', list(...DEMOS), {}),
  }
  const state = async () => {
    const { rows: blocks } = await db.query(
      `select b.id, b.page_id, b.type, b.position::float as position, b.version, b.settings, b.deleted_at is not null as trashed,
              (select jsonb_object_agg(t.locale, t.content) from block_translations t where t.block_id = b.id) as copy
         from blocks b where b.page_id in ($1, $2) order by b.page_id, b.position`,
      [home, work],
    )
    const { rows: pages } = await db.query(
      `select slug, seo, deleted_at is not null as trashed from pages where slug in ('home', 'work') or slug like 'demos/%' order by slug`,
    )
    return { blocks, pages }
  }
  const before = await state()
  const find = ({ blocks }, id) => blocks.find((block) => block.id === id)
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

  await db.exec(file)
  const after = await state()
  const carousel = after.blocks.filter((block) => block.type === 'lab_carousel')
  check(
    'the home page shows the Lab between the case studies and the next section, in both languages',
    carousel.length === 1 &&
      carousel[0].page_id === home &&
      carousel[0].position === 3500 &&
      carousel[0].settings.linkHref === '/lab/' &&
      carousel[0].copy.en.linkLabel === 'Open the Lab' &&
      carousel[0].copy.ru.linkLabel === 'Открыть Lab',
    JSON.stringify(carousel),
  )
  check(
    "the home page's case studies lose the line to the demos in both languages, and keep the rest",
    !/demos|демо/i.test(JSON.stringify(find(after, ids.homeList).copy)) &&
      find(after, ids.homeList).copy.en.items[0].page === 'work/yerkir' &&
      find(after, ids.homeList).copy.ru.title === 'Список',
    JSON.stringify(find(after, ids.homeList)),
  )
  const intro = find(after, ids.intro)
  check(
    "the intro of /work says nothing about demos, has no button, and keeps its picture",
    intro.copy.en.title === 'Four projects.' &&
      intro.copy.en.body === 'Client work first.' &&
      intro.copy.en.linkLabel === '' &&
      intro.copy.ru.title === 'Четыре проекта.' &&
      intro.copy.ru.body === 'Сначала коммерческие.' &&
      intro.copy.ru.linkLabel === '' &&
      intro.settings.linkHref === '/work' &&
      intro.settings.image === '/kept.webp',
    JSON.stringify(intro),
  )
  check(
    'words the owner wrote stay, and Russian without a word of its own gets none',
    same(find(after, ids.bare).copy, { en: { body: 'Kept.', title: 'Mine', linkLabel: '' }, ru: { linkLabel: '' } }),
    JSON.stringify(find(after, ids.bare).copy),
  )
  check(
    'the list of the four goes to the Trash, and a list that holds anything else stays',
    find(after, ids.demos).trashed && same(find(after, ids.cases), find(before, ids.cases)) && same(find(after, ids.mixed), find(before, ids.mixed)),
  )
  check(
    'the search description of /work ends where the demos began',
    after.pages.find((row) => row.slug === 'work').seo.en.description === 'Case studies of products I built end to end.' &&
      after.pages.find((row) => row.slug === 'work').seo.ru.description === 'Кейсы продуктов, которые я сделал от начала до конца.',
  )
  check(
    'the four pages go to the Trash, and no other page does',
    after.pages.filter((row) => row.trashed).map((row) => row.slug).join() === [...DEMOS].sort().join(),
    JSON.stringify(after.pages.map(({ slug, trashed }) => ({ slug, trashed }))),
  )
  check('the sections around them stay as they were', same(find(after, ids.next), find(before, ids.next)))

  await db.exec(file)
  check('a second run of 0088 changes nothing', same(await state(), after))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0089: no section of the four demos is in use
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0089_no_section_of_the_four_demos_is_in_use.sql'), 'utf8')
  const TYPES = `('logistics', 'logistics_detail', 'merch', 'merch_detail', 'ecommerce', 'ecommerce_detail', 'omnigrid', 'omnigrid_detail')`
  const left = async () =>
    (
      await db.query(
        `select count(*)::int as n from blocks b join pages p on p.id = b.page_id
          where b.type in ${TYPES} and b.deleted_at is null and p.deleted_at is null`,
      )
    ).rows[0].n

  await db.exec('begin')
  const page = async (slug) =>
    (
      await db.query(
        `insert into pages (slug, status) values ($1, 'published')
         on conflict (slug) do update set deleted_at = null returning id`,
        [slug],
      )
    ).rows[0].id
  const place = async (pageId, type, position) =>
    (await db.query(`insert into blocks (page_id, type, position) values ($1, $2, $3) returning id`, [pageId, type, position])).rows[0].id
  await db.query(`delete from blocks where page_id in (select id from pages where slug in ('work/merch', 'work/omnigrid'))`)
  const old = await page('work/merch')
  const oldText = await place(old, 'merch_detail', 90100)
  const reused = await page('work/omnigrid')
  const reusedDemo = await place(reused, 'omnigrid', 90100)
  const reusedStudy = await place(reused, 'case_study', 90200)
  const state = async () =>
    (
      await db.query(
        `select id, deleted_at is not null as trashed from pages where id = any($1)
          union all select id, deleted_at is not null from blocks where id = any($2)`,
        [[old, reused], [oldText, reusedDemo, reusedStudy]],
      )
    ).rows
  const trashed = (rows, id) => rows.find((row) => row.id === id).trashed

  await db.exec(file)
  const after = await state()
  check("a demo's old page goes to the Trash with its section still on it", trashed(after, old) && !trashed(after, oldText))
  check(
    'a page with another section on it stays, and loses only the demo',
    !trashed(after, reused) && trashed(after, reusedDemo) && !trashed(after, reusedStudy),
    JSON.stringify(after),
  )
  check('nothing of the four demos is in use after it, on any page', (await left()) === 0)

  await db.exec(file)
  check('a second run of 0089 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))
  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0090: the four demos leave the Trash
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0090_the_four_demos_leave_the_trash.sql'), 'utf8')
  // Rolled back at the end, so the pages the other tests left are there again.
  await db.exec('begin')
  await db.query(`delete from pages where slug in ('home', 'work') or slug like 'demos/%'`)
  // `nexusroute` is trashed, `omnigrid` was restored, and `another` is in the Trash for reasons of its own.
  const { rows: pages } = await db.query(
    `insert into pages (slug, status, deleted_at)
     values ('demos/nexusroute', 'published', now()), ('demos/omnigrid', 'published', null),
            ('demos/another', 'published', now()), ('work', 'published', null), ('home', 'published', null)
     returning id, slug`,
  )
  const pageId = (slug) => pages.find((page) => page.slug === slug).id
  const names = new Map()
  const add = async (name, slug, type, trashed, items) => {
    const { rows } = await db.query(
      `insert into blocks (page_id, type, position, deleted_at)
       values ($1, $2, $3, case when $4::boolean then now() end) returning id`,
      [pageId(slug), type, 1000 * (names.size + 1), trashed],
    )
    await db.query(
      `insert into block_translations (block_id, locale, content) values ($1, 'en', $2::jsonb), ($1, 'ru', '{}'::jsonb)`,
      [rows[0].id, JSON.stringify(items ? { items: items.map((page) => ({ page })) } : {})],
    )
    names.set(rows[0].id, name)
  }
  await add('demo', 'demos/nexusroute', 'logistics', false)
  await add('restored', 'demos/omnigrid', 'omnigrid', false)
  await add('other', 'demos/another', 'proof', false)
  await add('list', 'work', 'work_index', true, ['demos/nexusroute', 'demos/omnigrid'])
  await add('live list', 'work', 'work_index', false, ['demos/nexusroute'])
  await add('mixed list', 'work', 'work_index', true, ['demos/nexusroute', 'work/yerkir'])
  await add('empty list', 'work', 'work_index', true, [])
  await add('home list', 'home', 'work_index', true, ['demos/nexusroute'])
  const blockIds = [...names.keys()]
  await db.query(
    `insert into translation_reviews (unit_type, unit_id, locale, status)
     select 'seo', id, 'ru', 'ready' from unnest($1::text[]) as id
     union all select 'block', id, 'ru', null from unnest($2::text[]) as id`,
    [pages.map((page) => page.id), blockIds],
  )
  const state = async () => {
    const rows = async (sql, params) => (await db.query(sql, params)).rows
    const blocks = await rows(`select id from blocks where id = any($1::uuid[])`, [blockIds])
    const reviews = await rows(`select unit_id as id from translation_reviews where unit_id = any($1::text[])`, [
      [...pages.map((page) => page.id), ...blockIds],
    ])
    const name = ({ id }) => names.get(id) ?? pages.find((page) => page.id === id).slug
    return {
      pages: (await rows(`select id from pages where id = any($1::uuid[])`, [pages.map((page) => page.id)])).map(name).sort().join(),
      blocks: blocks.map(name).sort().join(),
      copy: (await rows(`select block_id from block_translations where block_id = any($1::uuid[])`, [blockIds])).length,
      reviews: reviews.map(name).sort().join(),
    }
  }

  await db.exec(file)
  const after = await state()
  check(
    'a trashed page of the four demos is deleted, and a restored one and the rest of the Trash stay',
    after.pages === 'demos/another,demos/omnigrid,home,work',
    JSON.stringify(after),
  )
  check(
    "its section goes with it, and so does the trashed list on /work: no live, mixed or empty list, and not the home page's",
    after.blocks === 'empty list,home list,live list,mixed list,other,restored' && after.copy === 12,
    JSON.stringify(after),
  )
  check(
    'the reviews of what 0090 deletes go, and the others stay',
    after.reviews === 'demos/another,demos/omnigrid,empty list,home,home list,live list,mixed list,other,restored,work',
    JSON.stringify(after),
  )

  await db.exec(file)
  check('a second run of 0090 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0091: the Lab's cards have Russian lines
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0091_the_lab_cards_have_russian_lines.sql'), 'utf8')
  // Rolled back at the end, so the Lab the other tests left is there again.
  await db.exec('begin')
  await db.query(`delete from entries where collection = 'lab' or slug = 'slow-query'`)
  const add = async (collection, slug, ru, { trashed = false, status = 'stale' } = {}) => {
    const { rows } = await db.query(
      `insert into entries (collection, slug, position, deleted_at)
       values ($1, $2, 1000, case when $3::boolean then now() end) returning id`,
      [collection, slug, trashed],
    )
    await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2::jsonb, 'ready')`, [
      rows[0].id,
      JSON.stringify({ title: slug, line: `English ${slug}` }),
    ])
    if (ru) {
      await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'ru', $2::jsonb, $3)`, [
        rows[0].id,
        JSON.stringify(ru),
        status,
      ])
      await db.query(`insert into translation_reviews (unit_type, unit_id, locale, source) values ('entry', $1, 'ru', '{"line": "before"}')`, [
        rows[0].id,
      ])
    }
    return rows[0].id
  }
  const OLD = 'Тепло и воздушные потоки города, смоделированные в браузере, а сам город генерируется в Web Worker.'
  const ids = {
    missing: await add('lab', 'slow-query', null),
    outdated: await add('lab', 'thermal', { title: 'Имя', line: OLD }),
    mine: await add('lab', 'camera', { line: 'Моя строка.' }, { status: 'ready' }),
    trashed: await add('lab', 'legal', null, { trashed: true }),
    unnamed: await add('lab', 'another', null),
    elsewhere: await add('projects', 'slow-query', null),
  }
  const state = async () => {
    const { rows } = await db.query(
      `select e.id, e.version, t.status, t.data, r.source, r.reviewed_at
         from entries e
         left join entry_translations t on t.entry_id = e.id and t.locale = 'ru'
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = 'ru'
        where e.id = any($1::uuid[])
        order by e.id`,
      [Object.values(ids)],
    )
    return rows
  }
  const before = await state()
  const find = (rows, id) => rows.find((row) => row.id === id)
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

  await db.exec(file)
  const after = await state()
  const missing = find(after, ids.missing)
  check(
    'a card with no Russian gets its line, and its name stays in English',
    missing.status === 'ready' && missing.data.line.startsWith('Почему список открывался') && !('title' in missing.data) && missing.version === 2,
    JSON.stringify(missing),
  )
  const outdated = find(after, ids.outdated)
  check(
    'a line from before is replaced, and the rest of its Russian stays',
    outdated.status === 'ready' && outdated.data.line.startsWith('Светлые крыши') && outdated.data.title === 'Имя',
    JSON.stringify(outdated),
  )
  check(
    'both are recorded as reviewed against the English beside them',
    missing.source?.line === 'English slow-query' && outdated.source?.line === 'English thermal' && Boolean(missing.reviewed_at && outdated.reviewed_at),
  )
  check(
    'a line someone wrote, a trashed row, another exhibit and another collection stay as they were',
    [ids.mine, ids.trashed, ids.unnamed, ids.elsewhere].every((id) => same(find(after, id), find(before, id))),
    JSON.stringify(after),
  )

  await db.exec(file)
  check('a second run of 0091 changes nothing', same(await state(), after))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0092: the facts say what is true now
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0092_the_facts_say_what_is_true_now.sql'), 'utf8')
  const constant = (name) => JSON.parse(new RegExp(`${name} constant jsonb := \\$json\\$([\\s\\S]*?)\\$json\\$`).exec(file)[1])
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  // Rolled back at the end, so what the other tests left is there again.
  await db.exec('begin')
  await db.query(`update pages set slug = slug || '-aside' where slug in ('about', 'work', 'work/norav', 'work/yerkir')`)
  await db.query(`update entries set slug = slug || '-aside' where collection = 'experience' and slug = 'yerkir'`)

  const pageId = async (slug, seo = {}) =>
    (await db.query(`insert into pages (slug, status, seo) values ($1, 'published', $2::jsonb) returning id`, [slug, JSON.stringify(seo)])).rows[0].id
  const add = async (page, type, en, ru, { status = 'ready', trashed = false } = {}) => {
    const { rows } = await db.query(
      `insert into blocks (page_id, type, position, deleted_at) values ($1, $2, 906, case when $3::boolean then now() end) returning id`,
      [page, type, trashed],
    )
    await db.query(
      `insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, $4)`,
      [rows[0].id, JSON.stringify(en), JSON.stringify(ru), status],
    )
    await db.query(`insert into translation_reviews (unit_type, unit_id, locale, source) values ('block', $1, 'ru', '{"before": true}')`, [rows[0].id])
    return rows[0].id
  }

  const LISTING = { en: constant('listing_was').en, ru: constant('listing_was').ru }
  const listing = (words) => ({ en: { title: 'About', description: words.en }, ru: { title: 'Обо мне', description: words.ru } })
  const aboutPage = await pageId('about', listing(LISTING))
  await db.query(`insert into translation_reviews (unit_type, unit_id, locale, status, source) values ('seo', $1, 'ru', 'ready', '{"before": true}')`, [aboutPage])
  const [work, norav, yerkir, contact] = [
    await pageId('work'),
    await pageId('work/norav'),
    await pageId('work/yerkir'),
    await pageId('added-for-0092'),
  ]

  const ROLE = 'Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows'
  const NAMED = { name: 'Norayr Avetisyan', role: ROLE, cvLabel: 'Download CV' }
  const numbers = (...values) => ({ items: values.map((value) => ({ value, label: `about ${value}` })) })
  const study = (body) => ({ format: 'Personal project', metrics: numbers('35+', '30+', '590+', '<1s').items, decisions: [{ body }] })
  const ids = {
    about: await add(aboutPage, 'about', NAMED, { cvLabel: 'Скачать CV' }),
    work: await add(work, 'metrics', numbers('600+', '35+', '590+'), numbers('600+', '35+', '590+')),
    norav: await add(
      norav,
      'case_study',
      study('There are 35+ numbered SQL migrations, never edited once shipped.'),
      study('Здесь 35+ пронумерованных SQL-миграций, и вышедшую в прод никто не правит.'),
    ),
    yerkir: await add(yerkir, 'case_study', { format: 'One-year contract, full-time' }, { format: 'Контракт на год, full-time' }, { status: 'stale' }),
    // The same words on another page, and in the Trash.
    elsewhere: await add(contact, 'metrics', numbers('35+', '590+'), { format: 'Контракт на год, full-time' }),
    trashed: await add(work, 'metrics', numbers('35+'), numbers('35+'), { trashed: true }),
  }

  const { rows: jobs } = await db.query(
    `insert into entries (collection, slug, position) values ('experience', 'yerkir', 1), ('experience', 'fendr-0092', 2) returning id, slug`,
  )
  for (const { id } of jobs) {
    await db.query(
      `insert into entry_translations (entry_id, locale, data, status)
       values ($1, 'en', '{"type": "One-year contract, full-time", "period": "Dec 2025"}', 'ready'),
              ($1, 'ru', '{"type": "Контракт на год, full-time", "period": "дек 2025"}', 'ready')`,
      [id],
    )
  }

  const PROFILE = {
    name: 'Norayr Avetisyan',
    roles: [
      { company: 'Yerkir Real Estate', type: 'One-year contract, full-time' },
      { company: 'Another', type: 'One-year contract, full-time' },
    ],
    knowsAbout: constant('topics_were'),
    skills: constant('stack_en'),
  }
  const setProfile = (value) =>
    db.query(`insert into settings (key, value) values ('profile', $1::jsonb) on conflict (key) do update set value = excluded.value`, [JSON.stringify(value)])
  await db.query(`delete from setting_translations where key = 'profile'`)
  await db.query(`delete from translation_reviews where unit_type = 'setting' and unit_id = 'profile'`)
  await setProfile(PROFILE)

  const state = async () => {
    const rows = async (sql, params = []) => (await db.query(sql, params)).rows
    const sections = await rows(
      `select b.id, b.version, t.locale, t.content, r.source
         from blocks b join block_translations t on t.block_id = b.id
         left join translation_reviews r on r.unit_type = 'block' and r.unit_id = b.id::text and r.locale = t.locale
        where b.id = any($1::uuid[]) order by b.id, t.locale`,
      [Object.values(ids)],
    )
    const section = (id) => {
      const [en, ru] = sections.filter((row) => row.id === id)
      return { version: en.version, en: en.content, ru: ru.content, reviewed: ru.source }
    }
    const timeline = await rows(
      `select e.slug, e.version, t.data ->> 'type' as type, t.data ->> 'period' as period, r.source ->> 'type' as reviewed
         from entries e join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.id = any($1::uuid[]) order by e.slug desc, t.locale`,
      [jobs.map((job) => job.id)],
    )
    return {
      ...Object.fromEntries(Object.entries(ids).map(([key, id]) => [key, section(id)])),
      timeline,
      seo: (await rows(`select seo from pages where id = $1`, [aboutPage]))[0].seo,
      seoReview: (await rows(`select source from translation_reviews where unit_type = 'seo' and unit_id = $1`, [aboutPage]))[0].source,
      profile: (await rows(`select value from settings where key = 'profile'`))[0].value,
      russian: await rows(`select value from setting_translations where key = 'profile' and locale = 'ru'`),
      profileReview: await rows(`select status, source from translation_reviews where unit_type = 'setting' and unit_id = 'profile' and locale = 'ru'`),
    }
  }
  const before = await state()

  await db.exec(file)
  const after = await state()
  const values = (list) => list.map((item) => item.value).join()
  check(
    "norav.dev's floors go up on /work and in its case study, in both languages, and the other numbers stay",
    [after.work.en, after.work.ru].every(({ items }) => values(items) === '600+,90+,3000+' && items[1].label === 'about 35+') &&
      [after.norav.en, after.norav.ru].every(({ metrics }) => values(metrics) === '90+,60+,3000+,<1s') &&
      after.norav.en.decisions[0].body.startsWith('There are 90+ numbered') &&
      after.norav.ru.decisions[0].body.startsWith('Здесь 90+ пронумерованных'),
    JSON.stringify([after.work, after.norav]),
  )
  check(
    "Yerkir's contract loses its year in the case study, on the timeline and in the profile, and no one else's does",
    after.yerkir.en.format === 'Contract, full-time' &&
      after.yerkir.ru.format === 'Контракт, full-time' &&
      after.timeline.map((row) => `${row.slug} ${row.type} ${row.period}`).join('; ') ===
        'yerkir Contract, full-time Dec 2025; yerkir Контракт, full-time дек 2025; ' +
          'fendr-0092 One-year contract, full-time Dec 2025; fendr-0092 Контракт на год, full-time дек 2025' &&
      after.profile.roles.map((role) => role.type).join('; ') === 'Contract, full-time; One-year contract, full-time',
    JSON.stringify([after.yerkir, after.timeline, after.profile.roles]),
  )
  check(
    'the Russian About has its own name and role, and the English one stays',
    same(after.about.en, before.about.en) &&
      after.about.ru.name === 'Норайр Аветисян' &&
      after.about.ru.role === ROLE.replace('AI workflows', 'AI-воркфлоу') &&
      after.about.ru.cvLabel === 'Скачать CV',
    JSON.stringify(after.about),
  )
  check(
    "/about's listing no longer promises the questions, and keeps its titles",
    same(after.seo, before.seo) === false &&
      after.seo.en.description === constant('listing_is').en &&
      after.seo.ru.description === constant('listing_is').ru &&
      after.seo.en.title === 'About' &&
      same(after.seoReview, after.seo.en),
    JSON.stringify(after.seo),
  )
  check(
    'the topics gain Node.js and PostgreSQL and lose Telegram Mini Apps',
    same(after.profile.knowsAbout, constant('topics_are')) &&
      !JSON.stringify(after.profile.knowsAbout).includes('Telegram') &&
      ['Node.js', 'PostgreSQL'].every((name) => after.profile.knowsAbout.some((topic) => topic.name === name)),
  )
  const [english, russian] = [constant('stack_en'), constant('stack_ru')]
  const tools = (group) => group.items.split(', ')
  check(
    'the Russian profile holds the stack: the same groups and tools in the same places, three phrases translated',
    same(after.russian, [{ value: { skills: russian } }]) &&
      russian.length === english.length &&
      russian.every((group, index) => tools(group).length === tools(english[index]).length) &&
      russian.flatMap((group, index) => tools(group).filter((tool, place) => tool !== tools(english[index])[place])).length === 3,
    JSON.stringify(after.russian),
  )
  check(
    'a ready translation is reviewed against the English beside it, and one behind stays behind',
    ['about', 'work', 'norav'].every((key) => same(after[key].reviewed, after[key].en)) &&
      after.timeline[1].reviewed === 'Contract, full-time' &&
      same(after.profileReview, [{ status: 'ready', source: after.profile }]) &&
      same(after.yerkir.reviewed, { before: true }),
    JSON.stringify([after.profileReview, after.yerkir.reviewed]),
  )
  check(
    'what changed is one version up, a section that changed in several places included',
    ['about', 'work', 'norav', 'yerkir'].every((key) => after[key].version === before[key].version + 1) &&
      after.timeline.map((row) => row.version).join() === '2,2,1,1',
  )
  check(
    'the same words on another page and in the Trash stay',
    same([after.elsewhere, after.trashed], [before.elsewhere, before.trashed]),
  )

  await db.exec(file)
  check('a second run of 0092 changes nothing', same(await state(), after))

  // What someone has rewritten since: a Russian profile, a stack, topics, a listing and a name.
  await db.query(`update setting_translations set value = '{"name": "Норайр"}' where key = 'profile'`)
  await setProfile({ ...PROFILE, knowsAbout: [{ name: 'React' }], roles: [{ company: 'Yerkir Real Estate', type: 'Part-time' }] })
  await db.query(`update pages set seo = $2::jsonb where id = $1`, [aboutPage, JSON.stringify(listing({ en: 'Mine.', ru: LISTING.ru }))])
  await db.query(`update block_translations set content = content || '{"name": "Норайр А."}' where block_id = $1 and locale = 'ru'`, [ids.about])
  await db.exec(file)
  const mine = await state()
  check(
    'what someone has rewritten stays',
    same(mine.russian, [{ value: { name: 'Норайр' } }]) &&
      same(mine.profile.knowsAbout, [{ name: 'React' }]) &&
      mine.profile.roles[0].type === 'Part-time' &&
      mine.seo.en.description === 'Mine.' &&
      mine.seo.ru.description === constant('listing_is').ru &&
      mine.about.ru.name === 'Норайр А.',
    JSON.stringify(mine.seo),
  )
  await db.query(`delete from setting_translations where key = 'profile'`)
  await setProfile({ ...PROFILE, skills: [...english].reverse() })
  await db.exec(file)
  check('the Russian stack is not laid over groups in another order', (await state()).russian.length === 0)

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0093: Voice to Text has a page
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0093_voice_to_text_has_a_page.sql'), 'utf8')
  const EN = 'A voice note of five minutes, and you need one address from it. Turn it into text, find the word and press the line to hear it. The recording is not uploaded.'
  const RU = 'Голосовое на пять минут, а нужен из него один адрес. Превратите его в текст, найдите слово и нажмите на строку, чтобы её услышать. Запись никуда не загружается.'
  await db.exec('begin')

  // The site as version 77 has it around this row: a hero somewhere, Voice Booth before and Arcade after.
  const {
    rows: [home],
  } = await db.query(
    `insert into pages (slug, status) values ('home', 'published')
     on conflict (slug) do update set status = 'published' returning id`,
  )
  await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100)`, [home.id])
  await db.query(`update entries set deleted_at = now() where collection = 'lab' and deleted_at is null`)
  await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', n.grp)
       from (values ('voice-booth', 7950, 'projects'), ('arcade', 8500, 'games')) as n(slug, position, grp)`,
  )
  const clear = async () => {
    await db.query(`delete from pages where slug = 'lab/voice-to-text'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'voice-to-text'`)
  }
  await clear()

  const state = async () => {
    const { rows: order } = await db.query(`select slug from entries where collection = 'lab' and deleted_at is null order by position`)
    const { rows: copy } = await db.query(
      `select e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         left join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'voice-to-text' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(
      `select p.status, p.seo, b.type, b.settings, b.is_visible, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = 'lab/voice-to-text' and p.deleted_at is null`,
    )
    return { order: order.map((row) => row.slug), copy, pages }
  }

  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    "Voice to Text joins the collection with the Lab catalog's name and line, and its line in Russian, reviewed against the English",
    after.copy.length === 2 &&
      en.locale === 'en' &&
      en.copy.title === 'Voice to Text' &&
      en.copy.line === EN &&
      ru.locale === 'ru' &&
      ru.copy.line === RU &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === EN &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it leads to its page, under Projects, with its -v1 poster and no clip, right after Voice Booth',
    en.is_visible &&
      en.data.href === '/lab/voice-to-text' &&
      en.data.group === 'projects' &&
      en.data.poster === '/assets/lab/voice-to-text-v1.webp' &&
      en.data.clip === '' &&
      after.order.join() === 'voice-booth,voice-to-text,arcade',
    JSON.stringify([en, after.order]),
  )
  const [page] = after.pages
  check(
    'it gets a published page with one lab_exhibit section naming it, and a listing of its whole name and line',
    after.pages.length === 1 &&
      page.status === 'published' &&
      page.type === 'lab_exhibit' &&
      page.is_visible &&
      page.settings.exhibit === 'voice-to-text' &&
      page.locale === 'en' &&
      page.content.exitLabel === 'Exit full screen' &&
      page.seo.en.title === 'Voice to Text — Lab' &&
      page.seo.en.description === EN,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0093 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await clear()
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'voice-to-text', 100, false, '{"href":"/lab/voice-to-text","poster":"/assets/lab/chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await state()
  check(
    'a hidden Voice to Text row made by hand keeps its copy and its place, and gets no page',
    byHand.copy.length === 1 && byHand.copy[0].copy.title === 'A name someone wrote' && Number(byHand.copy[0].position) === 100 && byHand.pages.length === 0,
    JSON.stringify(byHand),
  )

  await clear()
  await db.query(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null`)
  await db.exec(file)
  const empty = await state()
  check('a database without the site gets no Voice to Text', empty.copy.length === 0 && empty.pages.length === 0)

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0094: Neon Masks has a page
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0094_neon_masks_has_a_page.sql'), 'utf8')
  const EN = 'Thirteen heavy 3D models on one page, and it stays light. Choose a mask to load it, or load them all and watch what it costs.'
  const RU = 'Тринадцать тяжёлых 3D-моделей на одной странице, и она не тормозит. Выберите маску, и загрузится только она, или загрузите все сразу и посмотрите, чего это стоит.'
  await db.exec('begin')

  // The site as version 78 has it around this row: a hero somewhere, Vehicle Showroom before and CELLFORGE after.
  const {
    rows: [home],
  } = await db.query(
    `insert into pages (slug, status) values ('home', 'published')
     on conflict (slug) do update set status = 'published' returning id`,
  )
  await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100)`, [home.id])
  await db.query(`update entries set deleted_at = now() where collection = 'lab' and deleted_at is null`)
  await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', n.grp)
       from (values ('showroom', 7850, 'projects'), ('cellforge', 7900, 'projects')) as n(slug, position, grp)`,
  )
  const clear = async () => {
    await db.query(`delete from pages where slug = 'lab/neon-masks'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'neon-masks'`)
  }
  await clear()

  const state = async () => {
    const { rows: order } = await db.query(`select slug from entries where collection = 'lab' and deleted_at is null order by position`)
    const { rows: copy } = await db.query(
      `select e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         left join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'neon-masks' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(
      `select p.status, p.seo, b.type, b.settings, b.is_visible, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = 'lab/neon-masks' and p.deleted_at is null`,
    )
    return { order: order.map((row) => row.slug), copy, pages }
  }

  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    "Neon Masks joins the collection with the Lab catalog's name and line, and its line in Russian, reviewed against the English",
    after.copy.length === 2 &&
      en.locale === 'en' &&
      en.copy.title === 'Neon Masks' &&
      en.copy.line === EN &&
      ru.locale === 'ru' &&
      ru.copy.line === RU &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === EN &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it leads to its page, under Projects, with its -v1 poster and no clip, right after Vehicle Showroom',
    en.is_visible &&
      en.data.href === '/lab/neon-masks' &&
      en.data.group === 'projects' &&
      en.data.poster === '/assets/lab/neon-masks-v1.webp' &&
      en.data.clip === '' &&
      after.order.join() === 'showroom,neon-masks,cellforge',
    JSON.stringify([en, after.order]),
  )
  const [page] = after.pages
  check(
    'it gets a published page with one lab_exhibit section naming it, and a listing of its whole name and line',
    after.pages.length === 1 &&
      page.status === 'published' &&
      page.type === 'lab_exhibit' &&
      page.is_visible &&
      page.settings.exhibit === 'neon-masks' &&
      page.locale === 'en' &&
      page.content.exitLabel === 'Exit full screen' &&
      page.seo.en.title === 'Neon Masks — Lab' &&
      page.seo.en.description === EN,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0094 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await clear()
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'neon-masks', 100, false, '{"href":"/lab/neon-masks","poster":"/assets/lab/chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await state()
  check(
    'a hidden Neon Masks row made by hand keeps its copy and its place, and gets no page',
    byHand.copy.length === 1 && byHand.copy[0].copy.title === 'A name someone wrote' && Number(byHand.copy[0].position) === 100 && byHand.pages.length === 0,
    JSON.stringify(byHand),
  )

  await clear()
  await db.query(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null`)
  await db.exec(file)
  const empty = await state()
  check('a database without the site gets no Neon Masks', empty.copy.length === 0 && empty.pages.length === 0)

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0095: Hyper Conduit has a page
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0095_hyper_conduit_has_a_page.sql'), 'utf8')
  const EN = 'Games usually draw one shape and check hits against a simpler one. Here both come from the same model, so you only crash into what you can see.'
  const RU = 'Обычно игры рисуют одну форму, а столкновения считают по другой, упрощённой. Здесь обе берутся из одной модели, поэтому врезаетесь вы только в то, что видите.'
  await db.exec('begin')

  // The site as version 79 has it around this row: a hero somewhere, and Arcade the last of the Lab.
  const {
    rows: [home],
  } = await db.query(
    `insert into pages (slug, status) values ('home', 'published')
     on conflict (slug) do update set status = 'published' returning id`,
  )
  await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100)`, [home.id])
  await db.query(`update entries set deleted_at = now() where collection = 'lab' and deleted_at is null`)
  await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', n.grp)
       from (values ('voice-to-text', 7975, 'projects'), ('arcade', 8500, 'games')) as n(slug, position, grp)`,
  )
  const clear = async () => {
    await db.query(`delete from pages where slug = 'lab/hyper-conduit'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'hyper-conduit'`)
  }
  await clear()

  const state = async () => {
    const { rows: order } = await db.query(`select slug from entries where collection = 'lab' and deleted_at is null order by position`)
    const { rows: copy } = await db.query(
      `select e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         left join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'hyper-conduit' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(
      `select p.status, p.seo, b.type, b.settings, b.is_visible, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = 'lab/hyper-conduit' and p.deleted_at is null`,
    )
    return { order: order.map((row) => row.slug), copy, pages }
  }

  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    "Hyper Conduit joins the collection with the Lab catalog's name and line, and its line in Russian, reviewed against the English",
    after.copy.length === 2 &&
      en.locale === 'en' &&
      en.copy.title === 'Hyper Conduit' &&
      en.copy.line === EN &&
      ru.locale === 'ru' &&
      ru.copy.line === RU &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === EN &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it leads to its page, under Games, with its -v1 poster and no clip, after Arcade',
    en.is_visible &&
      en.data.href === '/lab/hyper-conduit' &&
      en.data.group === 'games' &&
      en.data.poster === '/assets/lab/hyper-conduit-v1.webp' &&
      en.data.clip === '' &&
      after.order.join() === 'voice-to-text,arcade,hyper-conduit',
    JSON.stringify([en, after.order]),
  )
  const [page] = after.pages
  check(
    'it gets a published page with one lab_exhibit section naming it, and a listing of its whole name and line',
    after.pages.length === 1 &&
      page.status === 'published' &&
      page.type === 'lab_exhibit' &&
      page.is_visible &&
      page.settings.exhibit === 'hyper-conduit' &&
      page.locale === 'en' &&
      page.content.exitLabel === 'Exit full screen' &&
      page.seo.en.title === 'Hyper Conduit — Lab' &&
      page.seo.en.description === EN,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0095 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await clear()
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'hyper-conduit', 100, false, '{"href":"/lab/hyper-conduit","poster":"/assets/lab/chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await state()
  check(
    'a hidden Hyper Conduit row made by hand keeps its copy and its place, and gets no page',
    byHand.copy.length === 1 && byHand.copy[0].copy.title === 'A name someone wrote' && Number(byHand.copy[0].position) === 100 && byHand.pages.length === 0,
    JSON.stringify(byHand),
  )

  await clear()
  await db.query(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null`)
  await db.exec(file)
  const empty = await state()
  check('a database without the site gets no Hyper Conduit', empty.copy.length === 0 && empty.pages.length === 0)

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0096: Magneto Puck has a page
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0096_magneto_puck_has_a_page.sql'), 'utf8')
  const EN = 'Air hockey with magnets, on a table that shows the force.'
  const RU = 'Аэрохоккей с магнитами. Стол из стрелок показывает, куда и как сильно магнит толкает шайбу.'
  await db.exec('begin')

  // The site as version 80 has it around this row: a hero somewhere, and Hyper Conduit the last of the Lab.
  const {
    rows: [home],
  } = await db.query(
    `insert into pages (slug, status) values ('home', 'published')
     on conflict (slug) do update set status = 'published' returning id`,
  )
  await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100)`, [home.id])
  await db.query(`update entries set deleted_at = now() where collection = 'lab' and deleted_at is null`)
  await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', n.grp)
       from (values ('arcade', 8500, 'games'), ('hyper-conduit', 8600, 'games')) as n(slug, position, grp)`,
  )
  const clear = async () => {
    await db.query(`delete from pages where slug = 'lab/magneto-puck'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'magneto-puck'`)
  }
  await clear()

  const state = async () => {
    const { rows: order } = await db.query(`select slug from entries where collection = 'lab' and deleted_at is null order by position`)
    const { rows: copy } = await db.query(
      `select e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         left join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'magneto-puck' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(
      `select p.status, p.seo, b.type, b.settings, b.is_visible, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = 'lab/magneto-puck' and p.deleted_at is null`,
    )
    return { order: order.map((row) => row.slug), copy, pages }
  }

  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    "Magneto Puck joins the collection with the Lab catalog's name and line, and its line in Russian, reviewed against the English",
    after.copy.length === 2 &&
      en.locale === 'en' &&
      en.copy.title === 'Magneto Puck' &&
      en.copy.line === EN &&
      ru.locale === 'ru' &&
      ru.copy.line === RU &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === EN &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it leads to its page, under Games, with its -v1 poster and no clip, after Hyper Conduit',
    en.is_visible &&
      en.data.href === '/lab/magneto-puck' &&
      en.data.group === 'games' &&
      en.data.poster === '/assets/lab/magneto-puck-v1.webp' &&
      en.data.clip === '' &&
      after.order.join() === 'arcade,hyper-conduit,magneto-puck',
    JSON.stringify([en, after.order]),
  )
  const [page] = after.pages
  check(
    'it gets a published page with one lab_exhibit section naming it, and a listing of its whole name and line',
    after.pages.length === 1 &&
      page.status === 'published' &&
      page.type === 'lab_exhibit' &&
      page.is_visible &&
      page.settings.exhibit === 'magneto-puck' &&
      page.locale === 'en' &&
      page.content.exitLabel === 'Exit full screen' &&
      page.seo.en.title === 'Magneto Puck — Lab' &&
      page.seo.en.description === EN,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0096 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await clear()
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'magneto-puck', 100, false, '{"href":"/lab/magneto-puck","poster":"/assets/lab/chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await state()
  check(
    'a hidden Magneto Puck row made by hand keeps its copy and its place, and gets no page',
    byHand.copy.length === 1 && byHand.copy[0].copy.title === 'A name someone wrote' && Number(byHand.copy[0].position) === 100 && byHand.pages.length === 0,
    JSON.stringify(byHand),
  )

  await clear()
  await db.query(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null`)
  await db.exec(file)
  const empty = await state()
  check('a database without the site gets no Magneto Puck', empty.copy.length === 0 && empty.pages.length === 0)

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0097: Heat Island Sandbox is a city
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0097_heat_island_sandbox_is_a_city.sql'), 'utf8')
  const WAS = {
    en: "Light roofs, trees or a wind corridor: which cools which street? Paint them on a generated district and watch the model's surface temperature answer in seconds.",
    ru: 'Светлые крыши, деревья или ветровой коридор: что охладит какую улицу? Раскрасьте сгенерированный район, и модель за секунды покажет температуру поверхностей.',
  }
  const IS = {
    en: 'Ten trees, one hot street. Plant them, drag the sun from morning to night, and see which side needs them more.',
    ru: 'Десять деревьев и одна раскалённая улица. Посадите их, прокрутите солнце с утра до ночи и посмотрите, на какой стороне они нужнее.',
  }
  await db.exec('begin')

  // The row and the page as version 81 has them, with the words given.
  const place = async ({ en, ru, poster }) => {
    await db.query(`delete from pages where slug = 'lab/thermal'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'thermal'`)
    const {
      rows: [row],
    } = await db.query(
      `insert into entries (collection, slug, position, is_visible, data) values ('lab', 'thermal', 1000, true, $1) returning id`,
      [JSON.stringify({ href: '/lab/thermal', poster, clip: '', group: 'projects' })],
    )
    await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`, [
      row.id,
      JSON.stringify({ title: 'Heat Island Sandbox', line: en }),
      JSON.stringify({ line: ru }),
    ])
    await db.query(
      `insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at) values ('entry', $1, 'ru', $2, now())
       on conflict (unit_type, unit_id, locale) do update set source = excluded.source`,
      [row.id, JSON.stringify({ title: 'Heat Island Sandbox', line: en })],
    )
    await db.query(`insert into pages (slug, status, seo) values ('lab/thermal', 'published', $1)`, [
      JSON.stringify({ en: { title: 'Heat Island Sandbox — Lab', description: en } }),
    ])
  }
  const state = async () => {
    const { rows: copy } = await db.query(
      `select e.version, e.position, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'thermal' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(`select seo from pages where slug = 'lab/thermal' and deleted_at is null`)
    return { copy, pages }
  }

  await place({ ...WAS, poster: '/assets/lab/thermal-v2.webp' })
  const before = await state()
  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    "Heat Island Sandbox's card says the new line in both languages, the Russian reviewed against the new English",
    en.copy.line === IS.en &&
      en.copy.title === 'Heat Island Sandbox' &&
      ru.copy.line === IS.ru &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === IS.en &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it shows the new poster, in its place and at its address, one version up',
    en.data.poster === '/assets/lab/thermal-v3.webp' &&
      en.data.href === '/lab/thermal' &&
      en.data.group === 'projects' &&
      Number(en.position) === 1000 &&
      en.version === before.copy[0].version + 1,
    JSON.stringify(en),
  )
  check(
    "its page's listing keeps its title and describes it with the new line",
    after.pages[0].seo.en.title === 'Heat Island Sandbox — Lab' && after.pages[0].seo.en.description === IS.en,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0097 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await place({ en: WAS.en, ru: 'Строка, которую кто-то написал.', poster: '/assets/lab/chosen.webp' })
  await db.exec(file)
  const russianByHand = await state()
  check(
    'a Russian line and a poster chosen by hand stay, and the line is marked behind the new English',
    russianByHand.copy[0].copy.line === IS.en &&
      russianByHand.copy[0].data.poster === '/assets/lab/chosen.webp' &&
      russianByHand.copy[1].copy.line === 'Строка, которую кто-то написал.' &&
      russianByHand.copy[1].status === 'stale' &&
      russianByHand.copy[1].reviewed?.line === WAS.en,
    JSON.stringify(russianByHand),
  )

  await place({ en: 'A line someone wrote.', ru: WAS.ru, poster: '/assets/lab/chosen.webp' })
  const written = await state()
  await db.exec(file)
  check('an English line written by hand stays, with everything beside it', JSON.stringify(await state()) === JSON.stringify(written))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0098: Optic Lab is a portrait
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0098_optic_lab_is_a_portrait.sql'), 'utf8')
  const WAS = {
    en: 'How much of the picture will be sharp? Change the aperture, focal length or focus, and a thin-lens model shows the depth of field as numbers and in the viewfinder.',
    ru: 'Какая часть кадра будет резкой? Меняйте диафрагму, фокусное расстояние и фокус: модель тонкой линзы покажет глубину резкости в числах и в видоискателе.',
  }
  const IS = {
    en: 'Two friends, one of them blurred. Turn the rings of a portrait lens until both faces are sharp and the lights behind them stay big.',
    ru: 'Двое друзей, и один из них размыт. Крутите кольца портретного объектива, пока оба лица не станут резкими, а огни за ними останутся большими.',
  }
  await db.exec('begin')

  // The row and the page as version 82 has them, with the words given.
  const place = async ({ en, ru, poster }) => {
    await db.query(`delete from pages where slug = 'lab/camera'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'camera'`)
    const {
      rows: [row],
    } = await db.query(
      `insert into entries (collection, slug, position, is_visible, data) values ('lab', 'camera', 4000, true, $1) returning id`,
      [JSON.stringify({ href: '/lab/camera', poster, clip: '', group: 'projects' })],
    )
    await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`, [
      row.id,
      JSON.stringify({ title: 'Optic Lab', line: en }),
      JSON.stringify({ line: ru }),
    ])
    await db.query(
      `insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at) values ('entry', $1, 'ru', $2, now())
       on conflict (unit_type, unit_id, locale) do update set source = excluded.source`,
      [row.id, JSON.stringify({ title: 'Optic Lab', line: en })],
    )
    await db.query(`insert into pages (slug, status, seo) values ('lab/camera', 'published', $1)`, [
      JSON.stringify({ en: { title: 'Optic Lab — Lab', description: en } }),
    ])
  }
  const state = async () => {
    const { rows: copy } = await db.query(
      `select e.version, e.position, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'camera' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(`select seo from pages where slug = 'lab/camera' and deleted_at is null`)
    return { copy, pages }
  }

  await place({ ...WAS, poster: '/assets/lab/camera-v2.webp' })
  const before = await state()
  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    "Optic Lab's card says the new line in both languages, the Russian reviewed against the new English",
    en.copy.line === IS.en &&
      en.copy.title === 'Optic Lab' &&
      ru.copy.line === IS.ru &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === IS.en &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it shows the new poster, in its place and at its address, one version up',
    en.data.poster === '/assets/lab/camera-v3.webp' &&
      en.data.href === '/lab/camera' &&
      en.data.group === 'projects' &&
      Number(en.position) === 4000 &&
      en.version === before.copy[0].version + 1,
    JSON.stringify(en),
  )
  check(
    "its page's listing keeps its title and describes it with the new line",
    after.pages[0].seo.en.title === 'Optic Lab — Lab' && after.pages[0].seo.en.description === IS.en,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0098 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await place({ en: WAS.en, ru: 'Строка, которую кто-то написал.', poster: '/assets/lab/chosen.webp' })
  await db.exec(file)
  const russianByHand = await state()
  check(
    'a Russian line and a poster chosen by hand stay, and the line is marked behind the new English',
    russianByHand.copy[0].copy.line === IS.en &&
      russianByHand.copy[0].data.poster === '/assets/lab/chosen.webp' &&
      russianByHand.copy[1].copy.line === 'Строка, которую кто-то написал.' &&
      russianByHand.copy[1].status === 'stale' &&
      russianByHand.copy[1].reviewed?.line === WAS.en,
    JSON.stringify(russianByHand),
  )

  await place({ en: 'A line someone wrote.', ru: WAS.ru, poster: '/assets/lab/chosen.webp' })
  const written = await state()
  await db.exec(file)
  check('an English line written by hand stays, with everything beside it', JSON.stringify(await state()) === JSON.stringify(written))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0099: Adaptive AI Legal OS is Sign Here
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0099_adaptive_ai_legal_os_is_sign_here.sql'), 'utf8')
  const WAS = {
    name: 'Adaptive AI Legal OS',
    en: "Streamed AI answers that don't move the page: each cell reserves its declared shape before the first word, and the browser measures the layout shift live.",
    ru: 'Ответы ИИ приходят потоком, а страница не прыгает: каждая ячейка держит место под ответ ещё до первого слова, и браузер тут же измеряет сдвиг вёрстки.',
  }
  const IS = {
    name: 'Sign Here',
    en: 'An AI is still writing its notes while you sign a lease. On the usual page the line runs away from your stamp. On the second page it stays put.',
    ru: 'ИИ ещё пишет заметки к договору, а вы его уже подписываете. На обычной странице строка убегает из-под печати. На второй стоит на месте.',
  }
  await db.exec('begin')

  // The row and the page as version 83 has them, with the words given.
  const place = async ({ name = WAS.name, en, ru, poster }) => {
    await db.query(`delete from pages where slug = 'lab/legal'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'legal'`)
    const {
      rows: [row],
    } = await db.query(
      `insert into entries (collection, slug, position, is_visible, data) values ('lab', 'legal', 8000, true, $1) returning id`,
      [JSON.stringify({ href: '/lab/legal', poster, clip: '', group: 'projects' })],
    )
    await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`, [
      row.id,
      JSON.stringify({ title: name, line: en }),
      JSON.stringify({ line: ru }),
    ])
    await db.query(
      `insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at) values ('entry', $1, 'ru', $2, now())
       on conflict (unit_type, unit_id, locale) do update set source = excluded.source`,
      [row.id, JSON.stringify({ title: name, line: en })],
    )
    await db.query(`insert into pages (slug, status, seo) values ('lab/legal', 'published', $1)`, [
      JSON.stringify({ en: { title: `${name} — Lab`, description: en } }),
    ])
  }
  const state = async () => {
    const { rows: copy } = await db.query(
      `select e.version, e.position, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'legal' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(`select seo from pages where slug = 'lab/legal' and deleted_at is null`)
    return { copy, pages }
  }

  await place({ ...WAS, poster: '/assets/lab/legal-v2.webp' })
  const before = await state()
  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    'the card says Sign Here and its new line in both languages, the Russian reviewed against the new English',
    en.copy.line === IS.en &&
      en.copy.title === IS.name &&
      ru.copy.line === IS.ru &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === IS.en &&
      ru.reviewed?.title === IS.name &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it shows the new poster, in its place and at its address, one version up',
    en.data.poster === '/assets/lab/legal-v3.webp' &&
      en.data.href === '/lab/legal' &&
      en.data.group === 'projects' &&
      Number(en.position) === 8000 &&
      en.version === before.copy[0].version + 1,
    JSON.stringify(en),
  )
  check(
    "its page's listing has the new name and describes it with the new line",
    after.pages[0].seo.en.title === 'Sign Here — Lab' && after.pages[0].seo.en.description === IS.en,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0099 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await place({ en: WAS.en, ru: 'Строка, которую кто-то написал.', poster: '/assets/lab/chosen.webp' })
  await db.exec(file)
  const russianByHand = await state()
  check(
    'a Russian line and a poster chosen by hand stay, and the line is marked behind the new English',
    russianByHand.copy[0].copy.line === IS.en &&
      russianByHand.copy[0].data.poster === '/assets/lab/chosen.webp' &&
      russianByHand.copy[1].copy.line === 'Строка, которую кто-то написал.' &&
      russianByHand.copy[1].status === 'stale' &&
      russianByHand.copy[1].reviewed?.line === WAS.en,
    JSON.stringify(russianByHand),
  )

  for (const [what, card] of [
    ['an English line', { en: 'A line someone wrote.' }],
    ['a name', { name: 'A Name Someone Chose', en: WAS.en }],
  ]) {
    await place({ ...card, ru: WAS.ru, poster: '/assets/lab/chosen.webp' })
    const { copy } = await state()
    await db.exec(file)
    check(`${what} written by hand stays, with the card beside it`, JSON.stringify((await state()).copy) === JSON.stringify(copy))
  }

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0100: Lift & Drag Tunnel is Stall
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0100_lift_and_drag_tunnel_is_stall.sql'), 'utf8')
  const WAS = {
    name: 'Lift & Drag Tunnel',
    en: 'Why does a wing lift, and what happens when it tilts too far? Tilt it, swap it for a cylinder or draw your own shape, and watch a 2D flow model answer.',
    ru: 'Почему крыло создаёт подъёмную силу и что будет, если наклонить его слишком сильно? Наклоните его, замените цилиндром или нарисуйте свою форму: ответит двумерная модель потока.',
  }
  const IS = {
    name: 'Stall',
    en: "Pull the nose up until the wing lets go. Pulling harder won't save the plane. Pushing the nose down will.",
    ru: 'Тяните нос вверх, пока крыло не отпустит воздух. Тянуть сильнее бесполезно. Самолёт спасает нос вниз.',
  }
  await db.exec('begin')

  // The row and the page as version 84 has them, with the words given.
  const place = async ({ name = WAS.name, en, ru, poster }) => {
    await db.query(`delete from pages where slug = 'lab/aero'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'aero'`)
    const {
      rows: [row],
    } = await db.query(
      `insert into entries (collection, slug, position, is_visible, data) values ('lab', 'aero', 7700, true, $1) returning id`,
      [JSON.stringify({ href: '/lab/aero', poster, clip: '', group: 'projects' })],
    )
    await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`, [
      row.id,
      JSON.stringify({ title: name, line: en }),
      JSON.stringify({ line: ru }),
    ])
    await db.query(
      `insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at) values ('entry', $1, 'ru', $2, now())
       on conflict (unit_type, unit_id, locale) do update set source = excluded.source`,
      [row.id, JSON.stringify({ title: name, line: en })],
    )
    await db.query(`insert into pages (slug, status, seo) values ('lab/aero', 'published', $1)`, [
      JSON.stringify({ en: { title: `${name} — Lab`, description: en } }),
    ])
  }
  const state = async () => {
    const { rows: copy } = await db.query(
      `select e.version, e.position, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'aero' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(`select seo from pages where slug = 'lab/aero' and deleted_at is null`)
    return { copy, pages }
  }

  await place({ ...WAS, poster: '/assets/lab/aero-v1.webp' })
  const before = await state()
  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    'the card says Stall and its new line in both languages, the Russian reviewed against the new English',
    en.copy.line === IS.en &&
      en.copy.title === IS.name &&
      ru.copy.line === IS.ru &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === IS.en &&
      ru.reviewed?.title === IS.name &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it shows the new poster, in its place and at its address, one version up',
    en.data.poster === '/assets/lab/aero-v2.webp' &&
      en.data.href === '/lab/aero' &&
      en.data.group === 'projects' &&
      Number(en.position) === 7700 &&
      en.version === before.copy[0].version + 1,
    JSON.stringify(en),
  )
  check(
    "its page's listing has the new name and describes it with the new line",
    after.pages[0].seo.en.title === 'Stall — Lab' && after.pages[0].seo.en.description === IS.en,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0100 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await place({ en: WAS.en, ru: 'Строка, которую кто-то написал.', poster: '/assets/lab/chosen.webp' })
  await db.exec(file)
  const russianByHand = await state()
  check(
    'a Russian line and a poster chosen by hand stay, and the line is marked behind the new English',
    russianByHand.copy[0].copy.line === IS.en &&
      russianByHand.copy[0].data.poster === '/assets/lab/chosen.webp' &&
      russianByHand.copy[1].copy.line === 'Строка, которую кто-то написал.' &&
      russianByHand.copy[1].status === 'stale' &&
      russianByHand.copy[1].reviewed?.line === WAS.en,
    JSON.stringify(russianByHand),
  )

  for (const [what, card] of [
    ['an English line', { en: 'A line someone wrote.' }],
    ['a name', { name: 'A Name Someone Chose', en: WAS.en }],
  ]) {
    await place({ ...card, ru: WAS.ru, poster: '/assets/lab/chosen.webp' })
    const { copy } = await state()
    await db.exec(file)
    check(`${what} written by hand stays, with the card beside it`, JSON.stringify((await state()).copy) === JSON.stringify(copy))
  }

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0101: QR Tree is four trees
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0101_qr_tree_is_four_trees.sql'), 'utf8')
  const NAME = 'QR Tree'
  const WAS = {
    en: 'A tree whose crown is a working QR code: type a link, look from above, and download it as SVG or PNG. A test decodes every render back to its link.',
    ru: 'Дерево с кроной из рабочего QR-кода: введите ссылку, посмотрите сверху и скачайте SVG или PNG. Тест считывает ссылку с каждого рендера.',
  }
  const IS = {
    en: "There's a link in this tree. Climb above it and the leaves line up into a QR code. Grow one from your own link, in any season.",
    ru: 'В этом дереве спрятана ссылка. Поднимитесь над ним, и листья сложатся в QR-код. Можно вырастить дерево из своей ссылки, в любое время года.',
  }
  await db.exec('begin')

  // The row and the page as version 85 has them, with the words given.
  const place = async ({ en, ru, poster }) => {
    await db.query(`delete from pages where slug = 'lab/qr-tree'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'qr-tree'`)
    const {
      rows: [row],
    } = await db.query(
      `insert into entries (collection, slug, position, is_visible, data) values ('lab', 'qr-tree', 7500, true, $1) returning id`,
      [JSON.stringify({ href: '/lab/qr-tree', poster, clip: '', group: 'projects' })],
    )
    await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`, [
      row.id,
      JSON.stringify({ title: NAME, line: en }),
      JSON.stringify({ line: ru }),
    ])
    await db.query(
      `insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at) values ('entry', $1, 'ru', $2, now())
       on conflict (unit_type, unit_id, locale) do update set source = excluded.source`,
      [row.id, JSON.stringify({ title: NAME, line: en })],
    )
    await db.query(`insert into pages (slug, status, seo) values ('lab/qr-tree', 'published', $1)`, [
      JSON.stringify({ en: { title: `${NAME} — Lab`, description: en } }),
    ])
  }
  const state = async () => {
    const { rows: copy } = await db.query(
      `select e.version, e.position, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'qr-tree' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(`select seo from pages where slug = 'lab/qr-tree' and deleted_at is null`)
    return { copy, pages }
  }

  await place({ ...WAS, poster: '/assets/lab/qr-tree-v1.webp' })
  const before = await state()
  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    'the card has its new line in both languages under its old name, the Russian reviewed against the new English',
    en.copy.line === IS.en &&
      en.copy.title === NAME &&
      ru.copy.line === IS.ru &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === IS.en &&
      ru.reviewed?.title === NAME &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it shows the new poster, in its place and at its address, one version up',
    en.data.poster === '/assets/lab/qr-tree-v2.webp' &&
      en.data.href === '/lab/qr-tree' &&
      en.data.group === 'projects' &&
      Number(en.position) === 7500 &&
      en.version === before.copy[0].version + 1,
    JSON.stringify(en),
  )
  check(
    "its page's listing keeps its name and describes it with the new line",
    after.pages[0].seo.en.title === `${NAME} — Lab` && after.pages[0].seo.en.description === IS.en,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0101 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await place({ en: WAS.en, ru: 'Строка, которую кто-то написал.', poster: '/assets/lab/chosen.webp' })
  await db.exec(file)
  const russianByHand = await state()
  check(
    'a Russian line and a poster chosen by hand stay, and the line is marked behind the new English',
    russianByHand.copy[0].copy.line === IS.en &&
      russianByHand.copy[0].data.poster === '/assets/lab/chosen.webp' &&
      russianByHand.copy[1].copy.line === 'Строка, которую кто-то написал.' &&
      russianByHand.copy[1].status === 'stale' &&
      russianByHand.copy[1].reviewed?.line === WAS.en,
    JSON.stringify(russianByHand),
  )

  await place({ en: 'A line someone wrote.', ru: WAS.ru, poster: '/assets/lab/chosen.webp' })
  const englishByHand = await state()
  await db.exec(file)
  check(
    'an English line written by hand stays, with the card and the listing beside it',
    JSON.stringify(await state()) === JSON.stringify(englishByHand),
  )

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0102: six more exhibits leave the Lab
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0102_six_more_exhibits_leave_the_lab.sql'), 'utf8')
  const GONE = ['cellforge', 'hands-free', 'lost-edits', 'neon-masks', 'slow-query', 'voice-to-text']
  const STAY = ['showroom', 'voice-booth']
  const ALL = [...GONE, ...STAY]
  // Rolled back at the end, so the Lab the other tests left is there again.
  await db.exec('begin')
  await db.query(`delete from pages where slug like 'lab/%'`)
  await db.query(`delete from entries where collection = 'lab'`)
  await db.query(
    `insert into entries (collection, slug, position, data)
     select 'lab', slug, 1000, jsonb_build_object('href', '/lab/' || slug) from unnest($1::text[]) as slug`,
    [ALL],
  )
  // A row of the same name in another collection is nobody's exhibit.
  const { rows: elsewhere } = await db.query(
    `insert into entries (collection, slug, position) values ('projects', 'slow-query', 1000) returning id`,
  )
  await db.query(
    `with page as (
       insert into pages (slug, status) select 'lab/' || slug, 'published' from unnest($1::text[]) as slug returning id, slug
     )
     insert into blocks (page_id, type, position, settings)
     select id, 'lab_exhibit', 1000, jsonb_build_object('exhibit', substr(slug, 5)) from page`,
    [ALL],
  )
  const state = async () => {
    const { rows: entries } = await db.query(
      `select slug, deleted_at is not null as trashed, version from entries where collection = 'lab' order by slug`,
    )
    const { rows: pages } = await db.query(
      `select substr(p.slug, 5) as slug, p.deleted_at is not null as trashed, b.deleted_at is not null as section_trashed
         from pages p
         join blocks b on b.page_id = p.id
        where p.slug like 'lab/%'
        order by p.slug`,
    )
    const { rows: other } = await db.query(`select deleted_at is not null as trashed, version from entries where id = $1`, [
      elsewhere[0].id,
    ])
    return { entries, pages, other: other[0] }
  }
  const slugs = (rows, trashed) =>
    rows
      .filter((row) => row.trashed === trashed)
      .map((row) => row.slug)
      .sort()
      .join()

  const before = await state()
  await db.exec(file)
  const after = await state()
  check(
    'the six more pages go to the Trash with their sections on them, and the others stay',
    slugs(after.pages, true) === GONE.join() &&
      slugs(after.pages, false) === STAY.join() &&
      after.pages.every((page) => !page.section_trashed),
    JSON.stringify(after.pages),
  )
  check(
    'the six more rows go to the Trash one version on, and the others stay as they were',
    slugs(after.entries, true) === GONE.join() &&
      slugs(after.entries, false) === STAY.join() &&
      after.entries.every((entry) => entry.version === (entry.trashed ? 2 : 1)) &&
      JSON.stringify(after.other) === JSON.stringify(before.other),
    JSON.stringify(after),
  )

  await db.exec(file)
  check('a second run of 0102 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0103: the six more exhibits leave the Trash
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0103_the_six_more_exhibits_leave_the_trash.sql'), 'utf8')
  // Rolled back at the end, so the Lab the other tests left is there again.
  await db.exec('begin')
  await db.query(`delete from pages where slug like 'lab/%'`)
  await db.query(`delete from entries where collection = 'lab'`)
  // `slow-query` is trashed, `cellforge` was restored, and `bomber` is in the Trash for reasons of its own.
  const { rows: pages } = await db.query(
    `insert into pages (slug, status, deleted_at)
     values ('lab/slow-query', 'published', now()), ('lab/cellforge', 'published', null), ('lab/bomber', 'published', now())
     returning id`,
  )
  const { rows: blocks } = await db.query(
    `insert into blocks (page_id, type, position) select id, 'lab_exhibit', 1000 from unnest($1::uuid[]) as id returning id`,
    [pages.map((page) => page.id)],
  )
  const { rows: entries } = await db.query(
    `insert into entries (collection, slug, position, deleted_at)
     values ('lab', 'slow-query', 1000, now()), ('lab', 'cellforge', 1000, null), ('lab', 'bomber', 1000, now()), ('projects', 'slow-query', 1000, now())
     returning id`,
  )
  const pageIds = pages.map((page) => page.id)
  const blockIds = blocks.map((block) => block.id)
  const entryIds = entries.map((entry) => entry.id)
  await db.query(`insert into block_translations (block_id, locale) select id, 'ru' from unnest($1::uuid[]) as id`, [blockIds])
  await db.query(`insert into entry_translations (entry_id, locale) select id, 'ru' from unnest($1::uuid[]) as id`, [entryIds])
  await db.query(
    `insert into translation_reviews (unit_type, unit_id, locale, status)
     select 'seo', id, 'ru', 'ready' from unnest($1::text[]) as id
     union all select 'block', id, 'ru', null from unnest($2::text[]) as id
     union all select 'entry', id, 'ru', null from unnest($3::text[]) as id`,
    [pageIds, blockIds, entryIds],
  )
  const state = async () => {
    const names = async (sql, params) => (await db.query(sql, params)).rows.map((row) => row.name).join()
    const count = async (sql, params) => Number((await db.query(sql, params)).rows[0].n)
    return {
      pages: await names(`select slug as name from pages where id = any($1::uuid[]) order by slug`, [pageIds]),
      entries: await names(
        `select collection || '/' || slug as name from entries where id = any($1::uuid[]) order by name`,
        [entryIds],
      ),
      sections: await count(`select count(*) as n from blocks where id = any($1::uuid[])`, [blockIds]),
      sectionCopy: await count(`select count(*) as n from block_translations where block_id = any($1::uuid[])`, [blockIds]),
      rowCopy: await count(`select count(*) as n from entry_translations where entry_id = any($1::uuid[])`, [entryIds]),
      reviews: await count(`select count(*) as n from translation_reviews where unit_id = any($1::text[])`, [
        [...pageIds, ...blockIds, ...entryIds],
      ]),
    }
  }

  await db.exec(file)
  const after = await state()
  check(
    'a trashed page of the six more is deleted with its section, and a restored one and the rest of the Trash stay',
    after.pages === 'lab/bomber,lab/cellforge' && after.sections === 2 && after.sectionCopy === 2,
    JSON.stringify(after),
  )
  check(
    'a trashed row of the six more is deleted with its copy, and only from the Lab',
    after.entries === 'lab/bomber,lab/cellforge,projects/slow-query' && after.rowCopy === 3,
    JSON.stringify(after),
  )
  check('the reviews of what 0103 deletes go, and the others stay', after.reviews === 7, JSON.stringify(after))

  await db.exec(file)
  check('a second run of 0103 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0104: Vehicle Showroom is Take It Apart
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0104_vehicle_showroom_is_take_it_apart.sql'), 'utf8')
  const WAS = {
    name: 'Vehicle Showroom',
    en: 'Where does a part sit in a machine, and what has to come off to reach it? Press Battery: the truck opens, shows it, and lists what to take off first.',
    ru: 'Где в машине стоит деталь и что снять, чтобы до неё добраться? Нажмите Battery: машина раскроется, покажет батарею и перечислит, что снять сначала.',
  }
  const IS = {
    name: 'Take It Apart',
    en: 'Four home-made machines have broken down, and someone is waiting for each. Pull any part: it comes off, or you see what holds it.',
    ru: 'Четыре самодельные машины заглохли, и каждую кто-то ждёт. Потяните любую деталь: она снимется, или вы увидите, что её держит.',
  }
  await db.exec('begin')

  // The row and the page as version 87 has them, with the words given.
  const place = async ({ name = WAS.name, en, ru, poster }) => {
    await db.query(`delete from pages where slug = 'lab/showroom'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'showroom'`)
    const {
      rows: [row],
    } = await db.query(
      `insert into entries (collection, slug, position, is_visible, data) values ('lab', 'showroom', 7850, true, $1) returning id`,
      [JSON.stringify({ href: '/lab/showroom', poster, clip: '', group: 'projects' })],
    )
    await db.query(`insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2, 'ready'), ($1, 'ru', $3, 'ready')`, [
      row.id,
      JSON.stringify({ title: name, line: en }),
      JSON.stringify({ line: ru }),
    ])
    await db.query(
      `insert into translation_reviews (unit_type, unit_id, locale, source, reviewed_at) values ('entry', $1, 'ru', $2, now())
       on conflict (unit_type, unit_id, locale) do update set source = excluded.source`,
      [row.id, JSON.stringify({ title: name, line: en })],
    )
    await db.query(`insert into pages (slug, status, seo) values ('lab/showroom', 'published', $1)`, [
      JSON.stringify({ en: { title: `${name} — Lab`, description: en } }),
    ])
  }
  const state = async () => {
    const { rows: copy } = await db.query(
      `select e.version, e.position, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'showroom' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(`select seo from pages where slug = 'lab/showroom' and deleted_at is null`)
    return { copy, pages }
  }

  await place({ ...WAS, poster: '/assets/lab/showroom-v1.webp' })
  const before = await state()
  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    'the card says Take It Apart and its new line in both languages, the Russian reviewed against the new English',
    en.copy.line === IS.en &&
      en.copy.title === IS.name &&
      ru.copy.line === IS.ru &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === IS.en &&
      ru.reviewed?.title === IS.name &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it shows the new poster, in its place and at its address, one version up',
    en.data.poster === '/assets/lab/showroom-v2.webp' &&
      en.data.href === '/lab/showroom' &&
      en.data.group === 'projects' &&
      Number(en.position) === 7850 &&
      en.version === before.copy[0].version + 1,
    JSON.stringify(en),
  )
  check(
    "its page's listing has the new name and describes it with the new line",
    after.pages[0].seo.en.title === 'Take It Apart — Lab' && after.pages[0].seo.en.description === IS.en,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('a second run of 0104 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await place({ en: WAS.en, ru: 'Строка, которую кто-то написал.', poster: '/assets/lab/chosen.webp' })
  await db.exec(file)
  const russianByHand = await state()
  check(
    'a Russian line and a poster chosen by hand stay, and the line is marked behind the new English',
    russianByHand.copy[0].copy.line === IS.en &&
      russianByHand.copy[0].data.poster === '/assets/lab/chosen.webp' &&
      russianByHand.copy[1].copy.line === 'Строка, которую кто-то написал.' &&
      russianByHand.copy[1].status === 'stale' &&
      russianByHand.copy[1].reviewed?.line === WAS.en,
    JSON.stringify(russianByHand),
  )

  for (const [what, card] of [
    ['an English line', { en: 'A line someone wrote.' }],
    ['a name', { name: 'A Name Someone Chose', en: WAS.en }],
  ]) {
    await place({ ...card, ru: WAS.ru, poster: '/assets/lab/chosen.webp' })
    const { copy } = await state()
    await db.exec(file)
    check(`${what} written by hand stays, with the card beside it`, JSON.stringify((await state()).copy) === JSON.stringify(copy))
  }

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0105: Arcade shows its room
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0105_arcade_shows_its_room.sql'), 'utf8')
  await db.exec('begin')

  const place = async (poster) => {
    await db.query(`delete from entries where collection = 'lab' and slug = 'arcade'`)
    await db.query(`insert into entries (collection, slug, position, is_visible, data) values ('lab', 'arcade', 8000, true, $1)`, [
      JSON.stringify({ href: '/lab/arcade', poster, clip: '', group: 'games' }),
    ])
  }
  const state = async () => (await db.query(`select version, position, is_visible, data from entries where collection = 'lab' and slug = 'arcade'`)).rows

  await place('/assets/lab/arcade-v1.webp')
  const [before] = await state()
  await db.exec(file)
  const [after] = await state()
  check(
    "Arcade's card shows the poster of its room, one version up, with the rest as it was",
    after.data.poster === '/assets/lab/arcade-v2.webp' &&
      after.version === before.version + 1 &&
      JSON.stringify({ ...after, version: 0, data: { ...after.data, poster: '' } }) === JSON.stringify({ ...before, version: 0, data: { ...before.data, poster: '' } }),
    JSON.stringify(after),
  )
  check('the poster 0105 names is in the repository', existsSync(join(root, '..', 'public', after.data.poster)))
  await db.exec(file)
  check('a second run of 0105 changes nothing', JSON.stringify(await state()) === JSON.stringify([after]))

  await place('/assets/lab/chosen.webp')
  const chosen = await state()
  await db.exec(file)
  check("a poster chosen by hand for Arcade stays", JSON.stringify(await state()) === JSON.stringify(chosen))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0106: Arcade shows the new CryoGrid
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0106_arcade_shows_the_new_cryogrid.sql'), 'utf8')
  await db.exec('begin')

  const place = async (poster) => {
    await db.query(`delete from entries where collection = 'lab' and slug = 'arcade'`)
    await db.query(`insert into entries (collection, slug, position, is_visible, data) values ('lab', 'arcade', 8000, true, $1)`, [
      JSON.stringify({ href: '/lab/arcade', poster, clip: '', group: 'games' }),
    ])
  }
  const state = async () => (await db.query(`select version, position, is_visible, data from entries where collection = 'lab' and slug = 'arcade'`)).rows

  await place('/assets/lab/arcade-v2.webp')
  const [before] = await state()
  await db.exec(file)
  const [after] = await state()
  check(
    "Arcade's card shows the poster with the new CryoGrid, one version up, with the rest as it was",
    after.data.poster === '/assets/lab/arcade-v3.webp' &&
      after.version === before.version + 1 &&
      JSON.stringify({ ...after, version: 0, data: { ...after.data, poster: '' } }) === JSON.stringify({ ...before, version: 0, data: { ...before.data, poster: '' } }),
    JSON.stringify(after),
  )
  check('the poster 0106 names is in the repository', existsSync(join(root, '..', 'public', after.data.poster)))
  await db.exec(file)
  check('a second run of 0106 changes nothing', JSON.stringify(await state()) === JSON.stringify([after]))

  await place('/assets/lab/chosen.webp')
  const chosen = await state()
  await db.exec(file)
  check("a poster chosen by hand for Arcade stays through 0106", JSON.stringify(await state()) === JSON.stringify(chosen))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0107: Arcade shows the new Blast Haulers
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0107_arcade_shows_the_new_blast_haulers.sql'), 'utf8')
  await db.exec('begin')

  const place = async (poster) => {
    await db.query(`delete from entries where collection = 'lab' and slug = 'arcade'`)
    await db.query(`insert into entries (collection, slug, position, is_visible, data) values ('lab', 'arcade', 8000, true, $1)`, [
      JSON.stringify({ href: '/lab/arcade', poster, clip: '', group: 'games' }),
    ])
  }
  const state = async () => (await db.query(`select version, position, is_visible, data from entries where collection = 'lab' and slug = 'arcade'`)).rows

  await place('/assets/lab/arcade-v3.webp')
  const [before] = await state()
  await db.exec(file)
  const [after] = await state()
  check(
    "Arcade's card shows the poster with the new Blast Haulers, one version up, with the rest as it was",
    after.data.poster === '/assets/lab/arcade-v4.webp' &&
      after.version === before.version + 1 &&
      JSON.stringify({ ...after, version: 0, data: { ...after.data, poster: '' } }) === JSON.stringify({ ...before, version: 0, data: { ...before.data, poster: '' } }),
    JSON.stringify(after),
  )
  check('the poster 0107 names is in the repository', existsSync(join(root, '..', 'public', after.data.poster)))
  await db.exec(file)
  check('a second run of 0107 changes nothing', JSON.stringify(await state()) === JSON.stringify([after]))

  await place('/assets/lab/chosen.webp')
  const chosen = await state()
  await db.exec(file)
  check("a poster chosen by hand for Arcade stays through 0107", JSON.stringify(await state()) === JSON.stringify(chosen))

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0108: Right Twice a Day has a page
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0108_right_twice_a_day_has_a_page.sql'), 'utf8')
  const EN = 'Four watches are wrong, each for its own reason. One small lever can make them look right. Let a day pass and see which one it cured.'
  const RU = 'Четверо часов врут, каждые по своей причине. Один маленький рычажок может сделать вид, что они идут верно. Пропустите сутки и посмотрите, какие из них он вылечил.'
  await db.exec('begin')

  // The site as version 91 has it around this row: a hero somewhere, and the two exhibits it stands between.
  const {
    rows: [home],
  } = await db.query(
    `insert into pages (slug, status) values ('home', 'published')
     on conflict (slug) do update set status = 'published' returning id`,
  )
  await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100)`, [home.id])
  await db.query(`update entries set deleted_at = now() where collection = 'lab' and deleted_at is null`)
  await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', n.grp)
       from (values ('showroom', 7850, 'projects'), ('voice-booth', 7950, 'projects')) as n(slug, position, grp)`,
  )
  const clear = async () => {
    await db.query(`delete from pages where slug = 'lab/chronos'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'chronos'`)
  }
  await clear()

  const state = async () => {
    const { rows: order } = await db.query(`select slug from entries where collection = 'lab' and deleted_at is null order by position`)
    const { rows: copy } = await db.query(
      `select e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         left join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'chronos' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(
      `select p.status, p.seo, b.type, b.settings, b.is_visible, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = 'lab/chronos' and p.deleted_at is null`,
    )
    return { order: order.map((row) => row.slug), copy, pages }
  }

  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    "Right Twice a Day joins the collection with the Lab catalog's name and line, and its line in Russian, reviewed against the English",
    after.copy.length === 2 &&
      en.locale === 'en' &&
      en.copy.title === 'Right Twice a Day' &&
      en.copy.line === EN &&
      ru.locale === 'ru' &&
      ru.copy.line === RU &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === EN &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it leads to its page, under Projects, with its -v1 poster and no clip, between Take It Apart and Voice Booth',
    en.is_visible &&
      en.data.href === '/lab/chronos' &&
      en.data.group === 'projects' &&
      en.data.poster === '/assets/lab/chronos-v1.webp' &&
      en.data.clip === '' &&
      after.order.join() === 'showroom,chronos,voice-booth',
    JSON.stringify([en, after.order]),
  )
  const [page] = after.pages
  check(
    'it gets a published page with one lab_exhibit section naming it, and a listing of its whole name and line',
    after.pages.length === 1 &&
      page.status === 'published' &&
      page.type === 'lab_exhibit' &&
      page.is_visible &&
      page.settings.exhibit === 'chronos' &&
      page.locale === 'en' &&
      page.content.exitLabel === 'Exit full screen' &&
      page.seo.en.title === 'Right Twice a Day — Lab' &&
      page.seo.en.description === EN,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('the poster 0108 names is in the repository', existsSync(join(root, '..', 'public', en.data.poster)))
  check('a second run of 0108 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await clear()
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'chronos', 100, false, '{"href":"/lab/chronos","poster":"/assets/lab/chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await state()
  check(
    'a hidden Right Twice a Day row made by hand keeps its copy and its place, and gets no page',
    byHand.copy.length === 1 && byHand.copy[0].copy.title === 'A name someone wrote' && Number(byHand.copy[0].position) === 100 && byHand.pages.length === 0,
    JSON.stringify(byHand),
  )

  await clear()
  await db.query(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null`)
  await db.exec(file)
  const empty = await state()
  check('a database without the site gets no Right Twice a Day', empty.copy.length === 0 && empty.pages.length === 0)

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0109: There Is No Mosquito has a page
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0109_there_is_no_mosquito_has_a_page.sql'), 'utf8')
  const EN = 'A radio play with no props. Four knobs make every sound: a mosquito, a dropped glass, the neighbours, the rain.'
  const RU = 'Радиоспектакль без реквизита. Четыре ручки делают все звуки: комара, упавший стакан, соседей, дождь.'
  await db.exec('begin')

  // The site as version 92 has it around this row: a hero somewhere, and the two exhibits it stands between.
  const {
    rows: [home],
  } = await db.query(
    `insert into pages (slug, status) values ('home', 'published')
     on conflict (slug) do update set status = 'published' returning id`,
  )
  await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100)`, [home.id])
  await db.query(`update entries set deleted_at = now() where collection = 'lab' and deleted_at is null`)
  await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', n.grp)
       from (values ('chronos', 7900, 'projects'), ('voice-booth', 7950, 'projects')) as n(slug, position, grp)`,
  )
  const clear = async () => {
    await db.query(`delete from pages where slug = 'lab/aether'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'aether'`)
  }
  await clear()

  const state = async () => {
    const { rows: order } = await db.query(`select slug from entries where collection = 'lab' and deleted_at is null order by position`)
    const { rows: copy } = await db.query(
      `select e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         left join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'aether' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(
      `select p.status, p.seo, b.type, b.settings, b.is_visible, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = 'lab/aether' and p.deleted_at is null`,
    )
    return { order: order.map((row) => row.slug), copy, pages }
  }

  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    "There Is No Mosquito joins the collection with the Lab catalog's name and line, and its line in Russian, reviewed against the English",
    after.copy.length === 2 &&
      en.locale === 'en' &&
      en.copy.title === 'There Is No Mosquito' &&
      en.copy.line === EN &&
      ru.locale === 'ru' &&
      ru.copy.line === RU &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === EN &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it leads to its page, under Projects, with its -v1 poster and no clip, between Right Twice a Day and Voice Booth',
    en.is_visible &&
      en.data.href === '/lab/aether' &&
      en.data.group === 'projects' &&
      en.data.poster === '/assets/lab/aether-v1.webp' &&
      en.data.clip === '' &&
      after.order.join() === 'chronos,aether,voice-booth',
    JSON.stringify([en, after.order]),
  )
  const [page] = after.pages
  check(
    'it gets a published page with one lab_exhibit section naming it, and a listing of its whole name and line',
    after.pages.length === 1 &&
      page.status === 'published' &&
      page.type === 'lab_exhibit' &&
      page.is_visible &&
      page.settings.exhibit === 'aether' &&
      page.locale === 'en' &&
      page.content.exitLabel === 'Exit full screen' &&
      page.seo.en.title === 'There Is No Mosquito — Lab' &&
      page.seo.en.description === EN,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('the poster 0109 names is in the repository', existsSync(join(root, '..', 'public', en.data.poster)))
  check('a second run of 0109 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await clear()
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'aether', 100, false, '{"href":"/lab/aether","poster":"/assets/lab/chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await state()
  check(
    'a hidden There Is No Mosquito row made by hand keeps its copy and its place, and gets no page',
    byHand.copy.length === 1 && byHand.copy[0].copy.title === 'A name someone wrote' && Number(byHand.copy[0].position) === 100 && byHand.pages.length === 0,
    JSON.stringify(byHand),
  )

  await clear()
  await db.query(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null`)
  await db.exec(file)
  const empty = await state()
  check('a database without the site gets no There Is No Mosquito', empty.copy.length === 0 && empty.pages.length === 0)

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0110: Combs Before Winter has a page
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0110_combs_before_winter_has_a_page.sql'), 'utf8')
  const EN = "Build the comb in summer. In winter the bees have to walk it, and honey they can't reach won't save them."
  const RU = 'Летом вы строите соты. Зимой пчёлы пойдут по ним, и мёд, до которого не дойти, их не спасёт.'
  await db.exec('begin')

  // The site as version 93 has it around this row: a hero somewhere, and the two exhibits it stands between.
  const {
    rows: [home],
  } = await db.query(
    `insert into pages (slug, status) values ('home', 'published')
     on conflict (slug) do update set status = 'published' returning id`,
  )
  await db.query(`insert into blocks (page_id, type, position) values ($1, 'hero', 100)`, [home.id])
  await db.query(`update entries set deleted_at = now() where collection = 'lab' and deleted_at is null`)
  await db.query(
    `insert into entries (collection, slug, position, is_visible, data)
     select 'lab', n.slug, n.position, true, jsonb_build_object('href', '/lab/' || n.slug, 'poster', '/assets/lab/' || n.slug || '-v1.webp', 'clip', '', 'group', n.grp)
       from (values ('arcade', 8500, 'games'), ('hyper-conduit', 8600, 'games')) as n(slug, position, grp)`,
  )
  const clear = async () => {
    await db.query(`delete from pages where slug = 'lab/combs'`)
    await db.query(`delete from entries where collection = 'lab' and slug = 'combs'`)
  }
  await clear()

  const state = async () => {
    const { rows: order } = await db.query(`select slug from entries where collection = 'lab' and deleted_at is null order by position`)
    const { rows: copy } = await db.query(
      `select e.position, e.is_visible, e.data, t.locale, t.data as copy, t.status, r.source as reviewed
         from entries e
         left join entry_translations t on t.entry_id = e.id
         left join translation_reviews r on r.unit_type = 'entry' and r.unit_id = e.id::text and r.locale = t.locale
        where e.collection = 'lab' and e.slug = 'combs' and e.deleted_at is null
        order by t.locale`,
    )
    const { rows: pages } = await db.query(
      `select p.status, p.seo, b.type, b.settings, b.is_visible, t.locale, t.content
         from pages p
         left join blocks b on b.page_id = p.id and b.deleted_at is null
         left join block_translations t on t.block_id = b.id
        where p.slug = 'lab/combs' and p.deleted_at is null`,
    )
    return { order: order.map((row) => row.slug), copy, pages }
  }

  await db.exec(file)
  const after = await state()
  const [en, ru] = after.copy
  check(
    "Combs Before Winter joins the collection with the Lab catalog's name and line, and its line in Russian, reviewed against the English",
    after.copy.length === 2 &&
      en.locale === 'en' &&
      en.copy.title === 'Combs Before Winter' &&
      en.copy.line === EN &&
      ru.locale === 'ru' &&
      ru.copy.line === RU &&
      !('title' in ru.copy) &&
      ru.reviewed?.line === EN &&
      after.copy.every((row) => row.status === 'ready'),
    JSON.stringify(after.copy),
  )
  check(
    'it leads to its page, under Games, with its -v1 poster and no clip, between Arcade and Hyper Conduit',
    en.is_visible &&
      en.data.href === '/lab/combs' &&
      en.data.group === 'games' &&
      en.data.poster === '/assets/lab/combs-v1.webp' &&
      en.data.clip === '' &&
      after.order.join() === 'arcade,combs,hyper-conduit',
    JSON.stringify([en, after.order]),
  )
  const [page] = after.pages
  check(
    'it gets a published page with one lab_exhibit section naming it, and a listing of its whole name and line',
    after.pages.length === 1 &&
      page.status === 'published' &&
      page.type === 'lab_exhibit' &&
      page.is_visible &&
      page.settings.exhibit === 'combs' &&
      page.locale === 'en' &&
      page.content.exitLabel === 'Exit full screen' &&
      page.seo.en.title === 'Combs Before Winter — Lab' &&
      page.seo.en.description === EN,
    JSON.stringify(after.pages),
  )

  await db.exec(file)
  check('the poster 0110 names is in the repository', existsSync(join(root, '..', 'public', en.data.poster)))
  check('a second run of 0110 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))

  await clear()
  await db.query(
    `with row as (
       insert into entries (collection, slug, position, is_visible, data)
       values ('lab', 'combs', 100, false, '{"href":"/lab/combs","poster":"/assets/lab/chosen.webp","clip":""}'::jsonb)
       returning id
     )
     insert into entry_translations (entry_id, locale, data, status)
     select id, 'en', '{"title":"A name someone wrote","line":"A line someone wrote."}'::jsonb, 'ready' from row`,
  )
  await db.exec(file)
  const byHand = await state()
  check(
    'a hidden Combs Before Winter row made by hand keeps its copy and its place, and gets no page',
    byHand.copy.length === 1 && byHand.copy[0].copy.title === 'A name someone wrote' && Number(byHand.copy[0].position) === 100 && byHand.pages.length === 0,
    JSON.stringify(byHand),
  )

  await clear()
  await db.query(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null`)
  await db.exec(file)
  const empty = await state()
  check('a database without the site gets no Combs Before Winter', empty.copy.length === 0 && empty.pages.length === 0)

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0111: Fendr is the second case
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0111_fendr_is_the_second_case.sql'), 'utf8')
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  // Rolled back at the end, so what the other tests left is there again.
  await db.exec('begin')
  await db.query(`update pages set slug = slug || '-aside' where slug in ('home', 'work', 'work/fendr')`)
  await db.query(`update entries set slug = slug || '-aside' where collection = 'experience' and slug = 'fendr'`)

  const pageId = async (slug) =>
    (await db.query(`insert into pages (slug, status) values ($1, 'published') returning id`, [slug])).rows[0].id
  const add = async (page, type, anchor, en, ru) => {
    const { rows } = await db.query(`insert into blocks (page_id, type, position, anchor_id) values ($1, $2, 911, $3) returning id`, [
      page,
      type,
      anchor,
    ])
    await db.query(
      `insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, 'ready')`,
      [rows[0].id, JSON.stringify(en), JSON.stringify(ru)],
    )
    return rows[0].id
  }
  const [home, work] = [await pageId('home'), await pageId('work')]
  const cases = ['yerkir', 'nova-prism', 'norav', 'yerevan-hood'].map((name) => ({ page: `work/${name}`, image: `/${name}.webp` }))
  const INTRO = {
    en: { title: 'Four projects.', body: 'The client work comes first: Yerkir and Nova Prism. After it, two projects of my own: this site, and a browser game I make with friends.' },
    ru: { title: 'Четыре проекта.', body: 'Сначала коммерческие проекты: Yerkir и Nova Prism. За ними два моих: этот сайт и браузерная игра, которую я делаю с друзьями.' },
  }
  const ids = {
    hero: await add(home, 'hero', 'hero', { subtitle: 'Engineer' }, {}),
    homeList: await add(home, 'work_index', 'case-studies', { title: 'Products.', items: cases }, { title: 'Продукты.' }),
    workList: await add(work, 'work_index', 'case-studies', { title: 'Products.', items: cases }, { title: 'Продукты.' }),
    intro: await add(work, 'projects_intro', 'work-intro', INTRO.en, INTRO.ru),
    card: await add(
      home,
      'capabilities',
      null,
      { cards: [{ proof: 'MTS: 200+ components · Fendr: 35 components, 24 patterns' }] },
      { cards: [{ proof: 'MTS: 200+ компонентов · Fendr: 35 компонентов, 24 паттерна' }] },
    ),
  }
  const {
    rows: [job],
  } = await db.query(`insert into entries (collection, slug, position) values ('experience', 'fendr', 911) returning id`)
  const achievements = (...lines) => ({ achievements: lines.map((text) => ({ text })) })
  await db.query(
    `insert into entry_translations (entry_id, locale, data, status) values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, 'ready')`,
    [
      job.id,
      JSON.stringify(achievements('A design system of 35 components and 24 patterns', '47 test files')),
      JSON.stringify(achievements('Дизайн-система из 35 компонентов и 24 паттернов', '47 тестовых файлов')),
    ],
  )
  const role = (company) => ({ company, highlights: [{ text: 'Design system of 35 components and 24 patterns' }, { text: '47 test files' }] })
  await db.query(
    `insert into settings (key, value) values ('profile', $1::jsonb) on conflict (key) do update set value = excluded.value`,
    [JSON.stringify({ name: 'Norayr', roles: [role('Fendr (via TIRSoft LLC)'), role('Another')] })],
  )

  const state = async () => ({
    blocks: (
      await db.query(
        `select b.id, b.version, t.locale, t.content, r.source as reviewed
           from blocks b
           join block_translations t on t.block_id = b.id
           left join translation_reviews r on r.unit_type = 'block' and r.unit_id = b.id::text and r.locale = t.locale
          where b.id = any($1::uuid[]) order by b.id, t.locale`,
        [Object.values(ids)],
      )
    ).rows,
    job: (await db.query(`select e.version, t.locale, t.data from entries e join entry_translations t on t.entry_id = e.id where e.id = $1 order by t.locale`, [job.id])).rows,
    profile: (await db.query(`select value from settings where key = 'profile'`)).rows[0].value,
    savedAt: (await db.query(`select ctid::text as row from settings where key = 'profile'`)).rows[0].row,
    page: (
      await db.query(
        `select b.id, b.type, b.anchor_id, b.settings, p.status, p.seo, en.content as en, ru.content as ru, r.source as reviewed
           from pages p join blocks b on b.page_id = p.id
           join block_translations en on en.block_id = b.id and en.locale = 'en'
           join block_translations ru on ru.block_id = b.id and ru.locale = 'ru'
           left join translation_reviews r on r.unit_type = 'block' and r.unit_id = b.id::text and r.locale = 'ru'
          where p.slug = 'work/fendr' and b.deleted_at is null order by b.position`,
      )
    ).rows,
  })
  const words = (now, id, locale) => now.blocks.find((row) => row.id === id && row.locale === locale)
  const before = await state()
  await db.exec(file)
  const after = await state()

  const [study, ask] = after.page
  check(
    '/work/fendr is published with its case study and the ask, in both languages',
    after.page.map((row) => row.type).join() === 'case_study,cta_banner' &&
      study.status === 'published' &&
      study.en.title === 'Fendr' &&
      ['figures', 'decisions', 'metrics', 'links'].every((list) => study.en[list].length === study.ru[list].length) &&
      same(study.reviewed, study.en) &&
      ask.settings.primaryHref === '/contact' &&
      study.seo.en.title.startsWith('Fendr') &&
      study.seo.ru.title.startsWith('Fendr'),
    JSON.stringify(after.page.map((row) => row.type)),
  )
  const files = [study.seo.en.ogImage, ...study.en.figures.map((figure) => figure.image)]
  check(
    'its screens are five pairs, a desktop then a phone, and every file 0111 names is in the repository',
    study.en.figures.length === 10 &&
      study.en.figures.every((figure, at) => figure.portrait === (at % 2 === 1)) &&
      files.every((path) => existsSync(join(root, '..', 'public', path))),
    files.filter((path) => !existsSync(join(root, '..', 'public', path))).join(),
  )
  check(
    'it says the data on its screens is blurred and that the product is not public yet',
    /blurred/.test(study.en.figures[0].caption) &&
      /размыты/.test(study.ru.figures[0].caption) &&
      /isn't public yet/.test(study.en.outcome) &&
      /ещё не открыт/.test(study.ru.outcome),
  )
  check(
    'both case lists name it right after Yerkir, and keep the rest in order',
    [ids.homeList, ids.workList].every(
      (id) =>
        words(after, id, 'en').content.items.map((item) => item.page).join() ===
        'work/yerkir,work/fendr,work/nova-prism,work/norav,work/yerevan-hood',
    ) && words(after, ids.homeList, 'en').content.items[2].image === '/nova-prism.webp',
  )
  check(
    "/work's intro counts five projects in both languages",
    words(after, ids.intro, 'en').content.title === 'Five projects.' &&
      words(after, ids.intro, 'ru').content.title === 'Пять проектов.' &&
      /Yerkir, Fendr/.test(words(after, ids.intro, 'ru').content.body),
  )
  check(
    "the counts are the code's on the home page, the timeline and Fendr's own role in the profile",
    /Fendr: 35 components, 35 patterns/.test(words(after, ids.card, 'en').content.cards[0].proof) &&
      /35 компонентов, 35 паттернов/.test(words(after, ids.card, 'ru').content.cards[0].proof) &&
      after.job.map((row) => row.data.achievements.map((line) => line.text).join('; ')).join(' | ') ===
        'A design system of 35 components and 35 patterns; 2300+ automated tests | Дизайн-система из 35 компонентов и 35 паттернов; 2300+ автотестов' &&
      same(after.profile.roles[0].highlights.map((line) => line.text), ['Design system of 35 components and 35 patterns', '2300+ automated tests']) &&
      same(after.profile.roles[1], before.profile.roles[1]),
    JSON.stringify([after.job, after.profile]),
  )
  check(
    'each changed row goes up by one version and is reviewed against its new English',
    after.blocks.every((row) => {
      const was = words(before, row.id, row.locale)
      if (row.id === ids.hero) return Number(row.version) === Number(was.version)
      return Number(row.version) === Number(was.version) + 1 && (row.locale === 'en' || same(row.reviewed, words(after, row.id, 'en').content))
    }) && after.job.every((row, at) => Number(row.version) === Number(before.job[at].version) + 1),
  )

  await db.exec(file)
  check('a second run of 0111 changes nothing', same(await state(), after))

  await db.query(`update pages set deleted_at = now() where slug = 'work/fendr'`)
  const withoutIt = JSON.stringify({ title: 'Products.', items: cases })
  await db.query(`update block_translations set content = $1::jsonb where locale = 'en' and block_id = any($2::uuid[])`, [withoutIt, [ids.homeList, ids.workList]])
  await db.exec(file)
  check(
    'a Fendr page in the Trash stays there, and no list names it',
    (await state()).blocks.filter((row) => row.locale === 'en' && row.content.items).every((row) => row.content.items.length === cases.length),
  )

  await db.query(`delete from pages where slug = 'work/fendr'`)
  await db.query(`update blocks set deleted_at = now() where type = 'hero' and deleted_at is null`)
  await db.exec(file)
  check('a database without the site gets no Fendr page', (await state()).page.length === 0)

  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// 0112: Yerkir shows the site as it is live now
// ---------------------------------------------------------------------------
{
  const file = readFileSync(join(root, 'migrations', '0112_yerkir_shows_the_live_site.sql'), 'utf8')
  const at = (name) => `/assets/case-studies/yerkir/${name}-v1.webp`
  // Rolled back at the end, so what the other tests left is there again.
  await db.exec('begin')
  await db.query(`update pages set slug = slug || '-aside' where slug in ('home', 'work', 'work/yerkir')`)
  const share = (alt) => ({ title: 'Yerkir', ogImage: '/assets/share/yerkir-v1.jpg', ogImageAlt: alt })
  const pageId = async (slug, seo = {}) =>
    (await db.query(`insert into pages (slug, status, seo) values ($1, 'published', $2::jsonb) returning id`, [slug, JSON.stringify(seo)])).rows[0].id
  const add = async (page, type, en, ru) => {
    const { rows } = await db.query(`insert into blocks (page_id, type, position) values ($1, $2, 912) returning id`, [page, type])
    await db.query(
      `insert into block_translations (block_id, locale, content, status) values ($1, 'en', $2::jsonb, 'ready'), ($1, 'ru', $3::jsonb, 'ready')`,
      [rows[0].id, JSON.stringify(en), JSON.stringify(ru)],
    )
    return rows[0].id
  }
  const cards = [{ page: 'work/yerkir', image: at('redesign-home-desktop') }, { page: 'work/fendr', image: '/fendr.webp' }]
  const ids = {
    study: await add(
      await pageId('work/yerkir', { en: share('The old home page'), ru: share('Старая главная') }),
      'case_study',
      { title: 'Yerkir', figures: ['redesign-home-desktop', 'redesign-home-phone', 'crm-list-desktop', 'crm-list-phone'].map((name) => ({ image: at(name), alt: name })) },
      // A Russian list may hold words alone, by place.
      { title: 'Yerkir', figures: [{ alt: 'Новая главная' }, { alt: 'Она же' }, { alt: 'CRM', image: at('crm-list-desktop'), portrait: false }, { alt: 'CRM на телефоне' }] },
    ),
    home: await add(await pageId('home'), 'work_index', { items: cards }, { title: 'Работы' }),
    work: await add(await pageId('work'), 'work_index', { items: cards }, { title: 'Работы' }),
  }
  const state = async () => ({
    blocks: (
      await db.query(
        `select b.id, b.version, t.locale, t.content, r.source as reviewed
           from blocks b
           join block_translations t on t.block_id = b.id
           left join translation_reviews r on r.unit_type = 'block' and r.unit_id = b.id::text and r.locale = t.locale
          where b.id = any($1::uuid[]) order by b.id, t.locale`,
        [Object.values(ids)],
      )
    ).rows,
    seo: (await db.query(`select seo, ctid::text as row from pages where slug = 'work/yerkir'`)).rows[0],
  })
  const words = (now, id, locale) => now.blocks.find((row) => row.id === id && row.locale === locale)
  // What the migration must leave alone: each case is set up, run and undone.
  const keeps = async (name, setUp) => {
    await db.exec('savepoint kept')
    await setUp()
    const start = JSON.stringify(await state())
    await db.exec(file)
    const end = JSON.stringify(await state())
    await db.exec('rollback to savepoint kept')
    return check(name, start === end)
  }
  const setFigures = (names) =>
    db.query(`update block_translations set content = jsonb_set(content, '{figures}', $2::jsonb) where block_id = $1 and locale = 'en'`, [
      ids.study,
      JSON.stringify(names.map((name) => ({ image: at(name), alt: name }))),
    ])
  const ownPictures = async () => {
    await db.query(`update blocks set deleted_at = now() where id = any($1::uuid[])`, [[ids.home, ids.work]])
    await db.query(`update pages set seo = '{"en": {"ogImage": "/own.jpg"}, "ru": {"ogImage": "/own.jpg"}}' where slug = 'work/yerkir'`)
  }
  await keeps('pictures someone has put there since stay', async () => {
    await ownPictures()
    await setFigures(['own-desktop', 'own-phone'])
  })
  await keeps('a case with no room for four more figures stays as it is', async () => {
    await ownPictures()
    await setFigures(['redesign-home-desktop', 'redesign-home-phone', 'a', 'b', 'c', 'd', 'e'])
  })
  await keeps('pages in the Trash stay as they are', () => db.query(`update pages set deleted_at = now() where slug in ('home', 'work', 'work/yerkir')`))

  await db.exec('savepoint draft')
  await db.query(`update block_translations set status = 'draft' where block_id = $1 and locale = 'ru'`, [ids.study])
  await db.exec(file)
  const draft = (await state()).blocks.find((row) => row.id === ids.study && row.locale === 'ru')
  check('Russian still in draft is not marked as reviewed', draft.reviewed === null && draft.content.figures.length === 8)
  await db.exec('rollback to savepoint draft')

  const seoSource = async () =>
    (
      await db.query(
        `select r.source from translation_reviews r join pages p on p.id::text = r.unit_id where r.unit_type = 'seo' and r.locale = 'ru' and p.slug = 'work/yerkir'`,
      )
    ).rows[0].source
  await db.query(
    `insert into translation_reviews (unit_type, unit_id, locale, status, source)
     select 'seo', id::text, 'ru', 'ready', seo -> 'en' from pages where slug = 'work/yerkir'`,
  )
  const before = await state()
  await db.exec(file)
  const after = await state()

  const figures = (locale) => words(after, ids.study, locale).content.figures
  const fresh = ['home', 'search', 'estate'].flatMap((name) => [`site-${name}-desktop`, `site-${name}-phone`])
  check(
    'the case opens on the live site, a desktop then a phone, and keeps the CRM after it',
    JSON.stringify(figures('en').map((figure) => figure.image)) === JSON.stringify([...fresh, 'crm-list-desktop', 'crm-list-phone'].map(at)) &&
      figures('en').slice(0, 6).every((figure, place) => figure.portrait === (place % 2 === 1)),
    JSON.stringify(figures('en').map((figure) => figure.image)),
  )
  check(
    'its Russian words stand at the same places',
    figures('ru').length === 8 && /yerkir-real\.com/.test(figures('ru')[0].caption) && figures('ru')[6].alt === 'CRM' && figures('ru')[7].alt === 'CRM на телефоне',
    JSON.stringify(figures('ru').map((figure) => figure.alt)),
  )
  check(
    'its Russian list keeps words alone, so a later English picture shows there too',
    figures('ru').every((figure) => Object.keys(figure).every((key) => key === 'alt' || key === 'caption')),
    JSON.stringify(figures('ru').map((figure) => Object.keys(figure))),
  )
  check(
    "Yerkir's cards show the live home page, and the others keep theirs",
    [ids.home, ids.work].every((id) => {
      const [first, second] = words(after, id, 'en').content.items
      return first.image === at('site-home-desktop') && first.page === 'work/yerkir' && second.image === '/fendr.webp'
    }),
  )
  check(
    'a shared link shows the live home page in both languages, under the same title',
    ['en', 'ru'].every(
      (locale) =>
        after.seo.seo[locale].ogImage === '/assets/share/yerkir-v2.jpg' &&
        after.seo.seo[locale].ogImageAlt === figures(locale)[0].alt &&
        after.seo.seo[locale].title === 'Yerkir',
    ),
  )
  check('its Russian words are reviewed against the new English ones', JSON.stringify(await seoSource()) === JSON.stringify(after.seo.seo.en))
  const files = [...figures('en').map((figure) => figure.image), after.seo.seo.en.ogImage]
  check(
    'every file 0112 names is in the repository',
    files.every((path) => existsSync(join(root, '..', 'public', path))),
    files.filter((path) => !existsSync(join(root, '..', 'public', path))).join(),
  )
  check(
    'each changed row goes up by one version and is reviewed against its new English',
    after.blocks.every(
      (row) =>
        Number(row.version) === Number(words(before, row.id, row.locale).version) + 1 &&
        (row.locale === 'en' || JSON.stringify(row.reviewed) === JSON.stringify(words(after, row.id, 'en').content)),
    ),
  )
  await db.exec(file)
  check('a second run of 0112 changes nothing', JSON.stringify(await state()) === JSON.stringify(after))
  await db.exec('rollback')
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
const width = Math.max(...results.map(([, name]) => name.length))
for (const [status, name, detail] of results) {
  const line = `  ${status}  ${name.padEnd(width)}${detail ? `  — ${detail}` : ''}`
  console.log(status === 'PASS' ? line : `\x1b[31m${line}\x1b[0m`)
}
console.log(`\n  ${pass} passed, ${fail} failed\n`)
await db.close()
process.exit(fail === 0 ? 0 : 1)
