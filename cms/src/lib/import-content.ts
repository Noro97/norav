/**
 * What `npm run import` writes: the content the site shipped before the CMS,
 * built from the frozen i18n namespaces in `cms/scripts/legacy-i18n` and checked
 * against the block registry. Nothing here touches the database, so the script
 * can refuse before its first write and a test can run the same checks.
 *
 * The English and Russian namespaces are paired with the values that were
 * hard-coded in the components (numbers, stacks, colours, URLs — none of which
 * were ever translatable), one block or entry per section. Translations are
 * stored as the localizable subset only — the Russian row holds no proficiency
 * levels or URLs, so editing those in English keeps both languages correct.
 */
import {
  experienceCollection,
  getBlockDefinition,
  mergeLocale,
  pickLocalized,
  validateBlockContent,
  validateEntryContent,
  validateEntryData,
  type Locale,
} from '@norav/content-schema'

/** i18n ran with keySeparator disabled, so every key is flat: "entries.0.role". */
export type NamespaceReader = (locale: Locale, name: string) => Record<string, string>

/**
 * "entries.0.achievements.1" → nested objects and arrays.
 *
 * A node becomes an array only when *every* key under it is numeric. The extra
 * namespace mixes the two — `cap.label` sits next to `cap.0.title` — and
 * turning that node into an array would silently drop the named siblings.
 */
function unflatten(flat: Record<string, string>): Record<string, unknown> {
  const root: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(flat)) {
    const parts = key.split('.')
    let node = root
    parts.forEach((part, index) => {
      if (index === parts.length - 1) {
        node[part] = value
        return
      }
      if (typeof node[part] !== 'object' || node[part] === null) node[part] = {}
      node = node[part] as Record<string, unknown>
    })
  }
  return arrayify(root) as Record<string, unknown>
}

function arrayify(value: unknown): unknown {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return value

  const entries = Object.entries(value as Record<string, unknown>).map(
    ([key, item]) => [key, arrayify(item)] as const,
  )
  const isList = entries.length > 0 && entries.every(([key]) => /^\d+$/.test(key))

  if (isList) {
    const list: unknown[] = []
    for (const [key, item] of entries) list[Number(key)] = item
    return list
  }
  return Object.fromEntries(entries)
}

const wrap = (values: readonly (string | undefined)[] | undefined, key: string) =>
  (values ?? []).map((text) => ({ [key]: text }))

// ---------------------------------------------------------------------------
// Values that lived in the components. They were never translatable — the CMS
// now stores them once, on the source locale.
// ---------------------------------------------------------------------------
const STAT_SHAPES = [
  { value: 7, prefix: '', suffix: '+' },
  { value: 10, prefix: '', suffix: 'M+' },
  { value: 6, prefix: '', suffix: '' },
  { value: 50, prefix: '', suffix: 'K+' },
]

const CAPABILITY_ICONS = ['Layers', 'Bot', 'Component', 'Gauge'] as const

const TECH = [
  'React', 'TypeScript', 'Next.js', 'Node.js', 'Tailwind CSS', 'GraphQL',
  'Supabase', 'PostgreSQL', 'Zustand', 'GSAP', 'Three.js', 'Vite',
  'Module Federation', 'Design Systems', 'Docker', 'AI Agents', 'MCP', 'Claude Code',
]

/** The mosaic's metric table, which lived in bento.data.ts. */
const BENTO_METRICS = [
  { key: 'lcp', value: 1.2, prefix: '<', suffix: 's', color: '#22c55e' },
  { key: 'bundle', value: 42, prefix: '', suffix: 'kb', color: '#22c55e' },
  { key: 'gpsNodes', value: 50, prefix: '', suffix: '+', color: '#eab308' },
  { key: 'testCoverage', value: 92, prefix: '', suffix: '%', color: '#22c55e' },
]

/** Which slot of the designed layout each micro tile occupies. */
const BENTO_TILE_SLOTS = [0, 1, 2, 3, 4]

/** Chip rows that lived inline in each case-study component. */
const CASE_STUDY_TECH: Record<string, string[]> = {
  logistics: ['Google Maps API', 'WebSocket', 'GeoJSON', 'Advanced Markers', 'Zustand'],
  merch: ['React State', 'JSON Sync', 'Derived Data', 'Typing Animation'],
  ecommerce: [
    'URL State', 'Faceted Search', 'Dependency Graph', 'React.useMemo',
    'Modal', 'Multi-step Form', 'Confetti',
  ],
  omnigrid: ['TanStack Query', 'TanStack Table', 'Zod', 'Virtual Scroll'],
  proof: [
    'Supabase Edge Functions', 'Google Gemini API', 'pgmq', 'FFmpeg.wasm',
    'Telegram Mini App SDK',
  ],
}

const SOCIAL_HREFS = {
  github: 'https://github.com/Noro97',
  linkedin: 'https://www.linkedin.com/in/norayravetisyan/',
  telegram: 'https://t.me/antarber',
  email: 'mailto:noroavetisyan@gmail.com',
} as const

const EXPERIENCE_SHAPES = [
  { slug: 'proof-app', period: 'Nov 2025 — Jun 2026', image: '/assets/img/exp-startup.png', stack: ['React', 'Vite', 'Supabase', 'Telegram TMA', 'AI Agents'] },
  { slug: 'vizogen', period: 'Sep 2025 — Feb 2026', image: '/assets/img/exp-dataviz.png', stack: ['React', 'TypeScript', 'Generative AI', 'SSE', 'Vercel'] },
  { slug: 'mts-web-services', period: 'Feb 2024 — Jun 2025', image: '/assets/img/exp-logistics.png', stack: ['React', 'TypeScript', 'Design Systems', 'Module Federation'] },
  { slug: 'appfox', period: 'Sep 2023 — Jan 2024', image: '/assets/img/exp-merch.png', stack: ['Next.js', 'TypeScript', 'Fintech', 'iGaming'] },
  { slug: 'tirsoft-lead', period: 'May 2020 — Sep 2023', image: '/assets/img/exp-startup.png', stack: ['Next.js', 'React', 'GraphQL', 'Node.js'] },
  { slug: 'tirsoft-frontend', period: 'Aug 2018 — May 2020', image: '/assets/img/exp-dataviz.png', stack: ['React', 'Redux', 'Sass', 'REST API'] },
]

/**
 * The case-studies intro was hard-coded English in App.tsx and never reached
 * i18n, so there is nothing to import for Russian — the block inherits the
 * English copy until someone translates it in the CMS.
 */
const PROJECTS_INTRO = {
  label: 'Selected Work · 2024 — 2026',
  heading: [
    { text: 'From zero to', accent: 'none', lineBreakAfter: false },
    { text: 'production', accent: 'crimson', lineBreakAfter: true },
    { text: 'in every frame.', accent: 'none', lineBreakAfter: false },
  ],
  body: 'Five years, six shipped products — logistics, commerce, merch AI, and an ops console powering thousands of daily users.',
  imageAlt:
    'A collage of shipped case studies — dashboards, mobile ops consoles, and commerce flows',
}

// ---------------------------------------------------------------------------
// Build one locale's content for every block
// ---------------------------------------------------------------------------
export function buildBlocks(read: NamespaceReader, locale: Locale): Record<string, unknown> {
  const about = read(locale, 'about')
  const extra = read(locale, 'extra')
  const skills = read(locale, 'skills')
  const experience = read(locale, 'experience')
  const common = read(locale, 'common')
  const projects = read(locale, 'projects')
  const bento = read(locale, 'bento')
  const terminal = read(locale, 'terminal')

  /** Each case study contributes its header; the demo's own labels stay in i18n. */
  const caseStudies = Object.fromEntries(
    Object.entries(CASE_STUDY_TECH).map(([key, tech]) => [
      key,
      {
        sectionLabel: projects[`${key}.sectionLabel`],
        title: projects[`${key}.title`],
        description: projects[`${key}.description`],
        techStack: wrap(tech, 'name'),
      },
    ]),
  )

  const aboutTree = unflatten(about) as {
    facts: Record<string, { label: string; value: string }>
    social: Record<string, string>
    bio: Record<string, string>
  }
  const extraTree = unflatten(extra) as {
    cap: Record<string, { title: string; body: string }> & { label: string; title: string; description: string }
    impact: Record<string, { label: string }> & { label: string }
    contact: Record<string, string>
  }

  return {
    about: {
      sectionLabel: about.sectionLabel,
      name: about.name,
      role: about.role,
      bio: {
        // The paragraph was five sibling keys concatenated verbatim, so the
        // spacing lived inside the values (" engineering rigor"). As runs, the
        // renderer owns the spacing — every run is trimmed, and one that opens
        // with punctuation attaches to the word before it.
        lead: [
          { text: about['bio.paragraph1.before'], accent: 'none' },
          { text: about['bio.paragraph1.highlight1'], accent: 'bright' },
          { text: about['bio.paragraph1.conjunction'], accent: 'none' },
          { text: about['bio.paragraph1.highlight2'], accent: 'crimson' },
          { text: about['bio.paragraph1.after'], accent: 'none' },
        ]
          .map((run) => ({ ...run, text: run.text?.trim() }))
          .filter((run) => run.text),
        paragraphs: [{ text: about['bio.paragraph2'] }, { text: about['bio.paragraph3'] }],
      },
      facts: ['location', 'experience', 'focus', 'status'].map((key) => ({
        label: aboutTree.facts[key]!.label,
        value: aboutTree.facts[key]!.value,
      })),
      statusLabel: common['status.available'],
      cvLabel: common['buttons.downloadCv'],
      socials: (['github', 'linkedin', 'telegram', 'email'] as const).map((icon) => ({
        icon,
        label: aboutTree.social[icon]!,
        href: SOCIAL_HREFS[icon],
      })),
    },

    impact_strip: {
      label: extraTree.impact.label,
      stats: STAT_SHAPES.map((shape, index) => ({
        ...shape,
        label: extraTree.impact[String(index)]!.label,
      })),
    },

    capabilities: {
      sectionLabel: extraTree.cap.label,
      title: extraTree.cap.title,
      description: extraTree.cap.description,
      cards: CAPABILITY_ICONS.map((icon, index) => ({
        icon,
        title: extraTree.cap[String(index)]!.title,
        body: extraTree.cap[String(index)]!.body,
      })),
    },

    experience: {
      sectionLabel: experience.sectionLabel,
      title: experience.title,
      description: experience.description,
    },

    tech_marquee: {
      label: skills.marqueeLabel,
      items: TECH.map((name) => ({ name })),
    },

    ...caseStudies,

    terminal_footer: {
      sectionLabel: terminal.sectionLabel,
      title: terminal.title,
      subtitle: terminal.subtitle,
      titleBar: terminal.titleBar,
      prompt: terminal.prompt,
      placeholder: terminal.placeholder,
      welcome: wrap([terminal['welcome.0'], terminal['welcome.1']], 'text'),
      whoami: {
        visitor: terminal['whoami.visitor'],
        exploring: terminal['whoami.exploring'],
        welcome: terminal['whoami.welcome'],
        hint: terminal['whoami.hint'],
      },
      hire: {
        message: terminal['sudo.hire.message'],
        openTo: terminal['sudo.hire.openTo'],
        location: terminal['sudo.hire.location'],
        burst: terminal['sudo.hire.burst'],
        niceTry: terminal['sudo.niceTry'],
      },
      // i18next interpolation syntax survives the move; the terminal does the
      // substitution itself now.
      commandNotFound: terminal.commandNotFound,
    },

    bento_grid: {
      sectionLabel: bento.sectionLabel,
      title: bento.title,
      description: bento.description,
      projects: ['nexusroute', 'merchforge', 'filtergraph', 'omnigrid', 'proof'].map((project) => ({
        project,
        title: bento[`projects.${project}.title`],
        description: bento[`projects.${project}.description`],
        cta: bento[`projects.${project}.cta`],
      })),
      tiles: BENTO_TILE_SLOTS.map((slot) => ({
        slot,
        title: bento[`tiles.${slot}.title`],
        description: bento[`tiles.${slot}.description`],
      })),
      dashboard: {
        title: bento['dashboard.title'],
        metrics: BENTO_METRICS.map((metric) => ({
          ...metric,
          label: bento[`dashboard.metrics.${metric.key}`],
          detail: bento[`dashboard.metrics.${metric.key}Detail`],
        })),
      },
      principles: [0, 1, 2, 3].map((i) => ({ text: bento[`marquee.principles.${i}`] })),
    },

    projects_intro: PROJECTS_INTRO,

    contact_cta: {
      availability: extraTree.contact.availability,
      label: extraTree.contact.label,
      title: extraTree.contact.title,
      body: extraTree.contact.body,
      emailLabel: extraTree.contact.email,
      socials: (['github', 'linkedin', 'telegram'] as const).map((icon) => ({
        icon,
        label: aboutTree.social[icon]!,
        href: SOCIAL_HREFS[icon],
      })),
    },
  }
}

interface BuiltEntry {
  slug: string
  data: unknown
  content: unknown
}

function buildEntries(read: NamespaceReader, locale: Locale): BuiltEntry[] {
  const tree = unflatten(read(locale, 'experience')) as {
    entries: { role: string; company: string; type: string; description: string; achievements: string[] }[]
  }
  return EXPERIENCE_SHAPES.map((shape, index) => {
    const row = tree.entries[index]!
    return {
      slug: shape.slug,
      data: { image: shape.image, stack: wrap(shape.stack, 'name') },
      content: {
        role: row.role,
        company: row.company,
        type: row.type,
        period: shape.period,
        description: row.description,
        achievements: wrap(row.achievements, 'text'),
      },
    }
  })
}

// ---------------------------------------------------------------------------
// Check everything before the script writes anything
// ---------------------------------------------------------------------------
export interface BlockPlacement {
  type: string
  anchor: string | null
}

/**
 * The page, in the order App.tsx rendered it. Anchors match the ids the
 * components already put in the DOM — the CMS does not invent new ones, so
 * existing links and the scroll-spy keep working.
 *
 * Widgets carry no content here: they are listed so the CMS owns where they sit
 * and whether they appear, which is what takes the page structure out of the
 * code.
 */
export const BLOCK_ORDER: readonly BlockPlacement[] = [
  { type: 'hero', anchor: 'hero' },
  { type: 'about', anchor: 'about' },
  { type: 'impact_strip', anchor: null },
  { type: 'capabilities', anchor: null },
  { type: 'experience', anchor: 'experience' },
  { type: 'tech_marquee', anchor: null },
  { type: 'bento_grid', anchor: 'overview' },
  { type: 'projects_intro', anchor: 'projects-intro' },
  { type: 'logistics', anchor: 'logistics' },
  { type: 'merch', anchor: 'merch' },
  { type: 'ecommerce', anchor: 'ecommerce' },
  { type: 'omnigrid', anchor: 'omnigrid' },
  { type: 'proof', anchor: 'proof' },
  { type: 'contact_cta', anchor: null },
  { type: 'terminal_footer', anchor: 'terminal' },
]

interface Translated {
  en: unknown
  ru: unknown
}

export interface PreparedBlock extends BlockPlacement {
  position: number
  settings: unknown
  /** Null for a block this import has no copy for: it is only placed. */
  content: Translated | null
}

export interface PreparedEntry {
  slug: string
  position: number
  data: unknown
  content: Translated
}

export interface PreparedImport {
  blocks: PreparedBlock[]
  entries: PreparedEntry[]
  problems: string[]
}

const describeIssues = (label: string, issues: { path: string; message: string }[]) =>
  issues.map((issue) => `${label}: ${issue.path} — ${issue.message}`)

function prepareBlocks(read: NamespaceReader, order: readonly BlockPlacement[]) {
  const en = buildBlocks(read, 'en')
  const ru = buildBlocks(read, 'ru')
  const blocks: PreparedBlock[] = []
  const problems: string[] = []

  for (const [index, { type, anchor }] of order.entries()) {
    const definition = getBlockDefinition(type)
    if (!definition) {
      problems.push(`${type}: no registry entry`)
      continue
    }
    const placement = { type, anchor, position: (index + 1) * 1000, settings: definition.defaults.settings }

    // A block this migration has no copy for — the hero, whose content the seed
    // owns — must be left alone. Falling back to the registry defaults here would
    // overwrite what the seed wrote, in English, and did.
    const source = en[type]
    if (!source) {
      blocks.push({ ...placement, content: null })
      continue
    }

    const sourceCheck = validateBlockContent(type, source)
    if (!sourceCheck.ok) {
      problems.push(...describeIssues(`${type} en`, sourceCheck.issues))
      continue
    }

    // Only the translatable leaves are stored for Russian; everything else is
    // inherited from English at publish time.
    const translation = pickLocalized(definition.form, ru[type] ?? sourceCheck.data)
    const mergedCheck = validateBlockContent(type, mergeLocale(sourceCheck.data, translation))
    if (!mergedCheck.ok) {
      problems.push(...describeIssues(`${type} ru`, mergedCheck.issues))
      continue
    }

    blocks.push({ ...placement, content: { en: sourceCheck.data, ru: translation } })
  }
  return { blocks, problems }
}

function prepareEntries(read: NamespaceReader) {
  const ru = buildEntries(read, 'ru')
  const entries: PreparedEntry[] = []
  const problems: string[] = []

  for (const [index, entry] of buildEntries(read, 'en').entries()) {
    const label = `experience/${entry.slug}`
    const dataCheck = validateEntryData('experience', entry.data)
    const contentCheck = validateEntryContent('experience', entry.content)
    if (!dataCheck.ok || !contentCheck.ok) {
      problems.push(
        ...describeIssues(label, [
          ...(dataCheck.ok ? [] : dataCheck.issues),
          ...(contentCheck.ok ? [] : contentCheck.issues),
        ]),
      )
      continue
    }

    const translation = pickLocalized(experienceCollection.form, ru[index]!.content)
    const mergedCheck = validateEntryContent('experience', mergeLocale(contentCheck.data, translation))
    if (!mergedCheck.ok) {
      problems.push(...describeIssues(`${label} ru`, mergedCheck.issues))
      continue
    }

    entries.push({
      slug: entry.slug,
      position: (index + 1) * 1000,
      data: dataCheck.data,
      content: { en: contentCheck.data, ru: translation },
    })
  }
  return { entries, problems }
}

/**
 * Builds and validates every block and entry. Anything in `problems` means the
 * script must write nothing: a type the registry no longer has, or content its
 * schema refuses in either language.
 */
export function prepareImport(
  read: NamespaceReader,
  order: readonly BlockPlacement[] = BLOCK_ORDER,
): PreparedImport {
  const blocks = prepareBlocks(read, order)
  const entries = prepareEntries(read)
  return {
    blocks: blocks.blocks,
    entries: entries.entries,
    problems: [...blocks.problems, ...entries.problems],
  }
}
