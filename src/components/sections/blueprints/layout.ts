import type { MerchConfig } from '@/types'
import { BUTTON } from '@/components/ui/button'

/*
 * What decides each demo's size: the classes that place its panels, and the lists that
 * fill them. The demo and its blueprint both read these, so the blueprint stays the
 * demo's size at every width and the demo's arrival moves nothing.
 */

// ── The two-panel demos: Proof and MerchForge ────────────────────────────────

export const DEMO_CARD = 'case-study-card grid grid-cols-1 lg:grid-cols-2 gap-0 overflow-hidden'
/** The controls' panel, on the left from 1024 px. */
export const PANEL = 'bg-tertiary-ink/[0.02] p-6 md:p-8 space-y-5'
/** An option among a few: words in the text face, the button's radius. */
export const CHIP = 'px-2.5 py-1.5 text-caption text-center rounded-md border'
/**
 * A row of chips, in cells no narrower than the widest chip in either face. Wrapped as a flex row,
 * the chips broke where their widths summed past the row's, and the fallback face's widths are a few
 * pixels off Sofia's: at 412 px the third chip fit in one face and not the other, so the row moved
 * when the font landed. A cell's width depends only on the row's.
 */
export const CHIPS = 'grid grid-cols-[repeat(auto-fill,minmax(8rem,1fr))] gap-2'
/** A demo's own action is comp B's button; its blueprint draws the same box (button.ts). */
export const DEMO_ACTION = BUTTON

// ── Proof ────────────────────────────────────────────────────────────────────

export const PROOF_RIGHT = 'bg-tertiary-bg p-6 md:p-8 border-t lg:border-t-0 lg:border-l border-tertiary-ink/5'
export const PROOF_NODE = 'flex items-center gap-3 px-4 py-3 rounded-lg border'

export interface Activity {
  key: string
  icon: string
  /** Proof App's `BASE_POINTS`: per rep, or per second of a plank. */
  pointsPerUnit: number
  unit: 'reps' | 'seconds'
  /** The sample set this run pretends to count. */
  count: number
}

// The five activities Proof App verifies, at its own rates. The worker awards
// rate × count physio points, so that's what a run shows.
export const ACTIVITIES: Activity[] = [
  { key: 'squats', icon: 'SQ', pointsPerUnit: 5, unit: 'reps', count: 12 },
  { key: 'pushups', icon: 'PU', pointsPerUnit: 7, unit: 'reps', count: 10 },
  { key: 'jumpingJacks', icon: 'JJ', pointsPerUnit: 3, unit: 'reps', count: 15 },
  { key: 'plank', icon: 'PL', pointsPerUnit: 10, unit: 'seconds', count: 60 },
  { key: 'burpees', icon: 'BR', pointsPerUnit: 10, unit: 'reps', count: 8 },
]

/** The first is the one the demo opens with, and the one its blueprint draws. */
export const LIVENESS_CHALLENGES = ['touchNose', 'waveHand', 'thumbsUp', 'pointCamera', 'peace'] as const

export const PIPELINE_NODES = [
  { key: 'tma', nodeKey: 'proof.nodes.tma' },
  { key: 'ffmpeg', nodeKey: 'proof.nodes.ffmpeg' },
  { key: 'supabase', nodeKey: 'proof.nodes.supabase' },
  { key: 'pgmq', nodeKey: 'proof.nodes.pgmq' },
  { key: 'gemini', nodeKey: 'proof.nodes.gemini' },
  { key: 'db', nodeKey: 'proof.nodes.db' },
]

// ── MerchForge ───────────────────────────────────────────────────────────────

export const MERCH_RIGHT = 'bg-tertiary-bg p-6 md:p-8 border-l border-tertiary-ink/5 relative'
export const MERCH_SIZE = 'h-10 min-w-10 px-2 text-caption font-mono rounded-md border'
export const MERCH_FIELD = 'w-full border rounded-md px-3 py-2 text-body-small'
export const MERCH_STEP = 'w-9 h-9 rounded-md border font-mono text-body-small'
export const MERCH_JSON = 'font-mono text-body-small leading-relaxed whitespace-pre-wrap break-words'

export const PRODUCT_TYPE_KEYS = [
  'merch.products.tshirt',
  'merch.products.hoodie',
  'merch.products.mug',
  'merch.products.poster',
  'merch.products.stickerPack',
] as const

export const PRODUCT_TYPE_VALUES = ['T-Shirt', 'Hoodie', 'Mug', 'Poster', 'Sticker Pack']

export const COLOR_KEYS = [
  'merch.colors.midnightBlack',
  'merch.colors.arcticWhite',
  'merch.colors.crimsonRed',
  'merch.colors.navyBlue',
  'merch.colors.forestGreen',
] as const

export const COLOR_VALUES = ['Midnight Black', 'Arctic White', 'Crimson Red', 'Navy Blue', 'Forest Green']

/**
 * What each product actually is. Sizes used to be one list of garment sizes
 * shown for all five, so a mug was offered in XS through XXL and its SKU came
 * out as MF-MUG-MB-M-S — a medium mug.
 */
export const PRODUCTS: Record<string, { price: number; sizes: string[]; defaultSize: string }> = {
  'T-Shirt': { price: 29.99, sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], defaultSize: 'M' },
  'Hoodie': { price: 59.99, sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], defaultSize: 'L' },
  'Mug': { price: 14.99, sizes: ['11oz', '15oz'], defaultSize: '11oz' },
  'Poster': { price: 24.99, sizes: ['A3', 'A2', 'A1'], defaultSize: 'A2' },
  'Sticker Pack': { price: 9.99, sizes: ['S', 'M', 'L'], defaultSize: 'M' },
}

/** What the demo opens on, and what its blueprint draws. */
export const DEFAULT_CONFIG: MerchConfig = {
  productType: 'T-Shirt',
  color: 'Midnight Black',
  size: 'M',
  text: 'Hello World',
  quantity: 1,
  premium: false,
}

export function generateSKU(config: MerchConfig): string {
  const type = config.productType.replace(/\s/g, '').slice(0, 3).toUpperCase()
  const color = config.color.split(' ').map((w) => w[0]).join('').toUpperCase()
  const size = config.size.toUpperCase()
  return `MF-${type}-${color}-${size}-${config.premium ? 'P' : 'S'}`
}

/** The order a configuration makes: what the live JSON panel types out. */
export function merchOutput(config: MerchConfig) {
  const basePrice = PRODUCTS[config.productType]?.price ?? 29.99
  const premiumMultiplier = config.premium ? 1.4 : 1.0
  const unitPrice = Math.round(basePrice * premiumMultiplier * 100) / 100
  const total = Math.round(unitPrice * config.quantity * 100) / 100

  return {
    product: {
      type: config.productType,
      color: config.color,
      size: config.size,
      customText: config.text,
    },
    options: {
      premium: config.premium,
      quantity: config.quantity,
    },
    pricing: {
      unitPrice,
      total,
      currency: 'USD',
    },
    meta: {
      sku: generateSKU(config),
      estimatedDays: config.premium ? 3 : 7,
      inStock: true,
    },
  }
}

// ── NexusRoute ───────────────────────────────────────────────────────────────

export const MAP_BOX = 'case-study-card relative aspect-[4/3] overflow-hidden bg-tertiary-card'
export const MAP_LABEL = 'case-study-pill absolute top-3 left-3 font-mono text-caption'
/** Under the map: the counts, the stress test, and the log line, which keeps its room before the map has loaded. */
export const LOGISTICS_CONTROLS = 'mt-6 space-y-6'
/** A metric's label stays on one line: "Маршруты" is 62 px in Sofia and 63 in the fallback, and a cell 62 px wide hyphenated it in one face only. */
export const LOGISTICS_METRIC = 'case-study-card px-3 py-4 text-center whitespace-nowrap'
export const LOGISTICS_LOG = 'font-mono text-caption space-y-1 max-h-20 overflow-hidden'

// Hub cities — Armenia + neighbouring region
export const HUBS: [number, number, string][] = [
  [44.51, 40.18, 'Yerevan'], [44.50, 40.79, 'Vanadzor'], [43.87, 40.30, 'Gyumri'],
  [44.72, 41.72, 'Tbilisi'], [41.64, 41.63, 'Batumi'], [43.59, 41.99, 'Kutaisi'],
  [28.98, 41.01, 'Istanbul'], [32.86, 39.93, 'Ankara'], [35.32, 37.00, 'Adana'],
  [51.39, 35.69, 'Tehran'], [51.66, 32.65, 'Isfahan'], [46.30, 38.08, 'Tabriz'],
]

// ── FilterGraph ──────────────────────────────────────────────────────────────

export const SHOP_GRID = 'grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-8 items-stretch'
export const SHOP_SIDEBAR = 'flex flex-col gap-5'
export const SHOP_CARD = 'case-study-card p-4'
export const SHOP_CATEGORY = 'flex items-center gap-2.5 w-full py-1.5'
export const SHOP_SORT = 'w-full text-left px-2 py-1.5 rounded-md text-caption'
export const SHOP_TILES = 'grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3'
export const SHOP_TILE = 'case-study-card p-3'
export const SHOP_PAGE = 'w-8 h-8 rounded-md border'
/** A product's picture, in a tile and in its modal: one quiet surface for every category, which the words on it name (D5). */
export const PRODUCT_ART = 'bg-tertiary-ink/[0.04] border border-tertiary-ink/[0.06]'
/** The dependency graph's drawing, which is as tall as this makes it at the sidebar's width. */
export const FILTER_GRAPH_VIEWBOX = '0 0 300 120'

export const ITEMS_PER_PAGE = 12

export const CATEGORIES = ['Electronics', 'Clothing', 'Home', 'Sports']
export const SUBCATEGORIES: Record<string, string[]> = {
  Electronics: ['Phones', 'Laptops', 'Audio'],
  Clothing: ['Shirts', 'Pants', 'Shoes'],
  Home: ['Kitchen', 'Furniture', 'Decor'],
  Sports: ['Fitness', 'Outdoor', 'Team'],
}

export const PRODUCT_NAMES: Record<string, string[]> = {
  Phones: ['Pixel Pro 9', 'Galaxy S25', 'iPhone 16', 'OnePlus 13', 'Xperia V'],
  Laptops: ['MacBook Air M4', 'ThinkPad X1', 'Surface Pro', 'XPS 15', 'Gram 17'],
  Audio: ['AirPods Max', 'WH-1000XM6', 'Momentum 5', 'Buds Pro 3', 'QuietComfort'],
  Shirts: ['Oxford Classic', 'Linen Breeze', 'Tech Polo', 'Merino Crew'],
  Pants: ['Chino Slim', 'Cargo Tech', 'Jogger Pro', 'Denim Raw'],
  Shoes: ['Runner GT', 'Trail X3', 'Loafer Suede', 'Boot Chelsea'],
  Kitchen: ['Brew Station', 'Chef Knife Set', 'Cast Iron Pro', 'Blender Turbo', 'Rice Cooker'],
  Furniture: ['Desk Stand Up', 'Chair Ergo Pro', 'Shelf Modular', 'Lamp Arc', 'Sofa Compact'],
  Decor: ['Planter Geo', 'Mirror Round', 'Clock Minimal', 'Rug Woven', 'Vase Ceramic'],
  Fitness: ['Dumbbell Set', 'Yoga Mat Pro', 'Resistance Kit', 'Jump Rope'],
  Outdoor: ['Tent Ultra', 'Pack 40L', 'Hammock Lite', 'Headlamp 600'],
  Team: ['Jersey Custom', 'Ball Match', 'Goal Net', 'Whistle Pro'],
}

/** How many products each category holds. */
export const categoryCount = (category: string) =>
  (SUBCATEGORIES[category] ?? []).reduce((count, sub) => count + (PRODUCT_NAMES[sub]?.length ?? 0), 0)

export const PRODUCT_TOTAL = CATEGORIES.reduce((count, category) => count + categoryCount(category), 0)

export const SORT_OPTION_KEYS: { value: string; labelKey: string }[] = [
  { value: 'price-asc', labelKey: 'ecommerce.sort.priceLowHigh' },
  { value: 'price-desc', labelKey: 'ecommerce.sort.priceHighLow' },
  { value: 'name-asc', labelKey: 'ecommerce.sort.nameAZ' },
]

/** The address a page is drawn for, as main.tsx matches it: without a trailing slash. */
export const pagePath = (pathname: string) => pathname.replace(/(.)\/$/, '$1')

// ── OmniGrid ─────────────────────────────────────────────────────────────────

export const TABLE_BODY = 'relative z-10 grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-6 items-start'
export const TABLE_SIDEBAR = 'flex flex-col gap-4'
export const TABLE_CARD = 'case-study-card p-5'
export const TABLE_FILTER_BAR = 'flex flex-col sm:flex-row items-start sm:items-center gap-3 mb-4'
export const TABLE_FILTER = 'w-full pl-9 pr-4 py-2.5 text-caption border rounded-md'
export const TABLE_STATS = 'flex items-center gap-3 text-caption font-mono'
/** The table's height once its hundred rows are in, and while they're on their way. */
export const TABLE_HEIGHT = 'h-[600px]'
export const TABLE_HEAD_CELL = 'type-label px-3 py-3 text-left font-normal truncate'
export const CACHE_FLOW_VIEWBOX = '0 0 240 80'
