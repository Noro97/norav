import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { demoBlock, demoCode } from '../demo/DemoFrame'
import { OUTLINE, Words } from './kit'
import {
  CATEGORIES,
  FILTER_GRAPH_VIEWBOX,
  ITEMS_PER_PAGE,
  PRODUCT_NAMES,
  PRODUCT_TOTAL,
  SHOP_CARD,
  SHOP_CATEGORY,
  SHOP_GRID,
  SHOP_PAGE,
  SHOP_SIDEBAR,
  SHOP_SORT,
  SHOP_TILE,
  SHOP_TILES,
  SORT_OPTION_KEYS,
  categoryCount,
  pagePath,
} from './layout'

/** The filters, the subcategories, the sort and the price, and the result they feed. */
const GRAPH_NODES = [
  { x: 50, y: 30, r: 18 },
  { x: 150, y: 30, r: 18 },
  { x: 250, y: 30, r: 18 },
  { x: 100, y: 95, r: 18 },
  { x: 200, y: 95, r: 22 },
]

const PAGES = Math.ceil(PRODUCT_TOTAL / ITEMS_PER_PAGE)

/** Names from the demo's own catalog, so the page carries no filler. The demo's first page depends on prices it draws at random. */
const FIRST_PAGE = Object.values(PRODUCT_NAMES).flat().slice(0, ITEMS_PER_PAGE)

/**
 * FilterGraph with no filter set: every product, the first page of them, sorted by price.
 * A link with filters in its query, copied from the demo's URL card, draws a different
 * stage once the demo arrives: the prerendered page can't know the query.
 */
export function EcommerceBlueprint() {
  const { t } = useTranslation(['projects', 'common'])
  const { pathname } = useLocation()

  return (
    <div className={SHOP_GRID}>
      <div className={SHOP_SIDEBAR}>
        <div className={SHOP_CARD}>
          <Words className="type-label block mb-3">{t('projects:ecommerce.filterDependencyGraph')}</Words>
          <svg viewBox={FILTER_GRAPH_VIEWBOX} className="w-full text-tertiary-ink/15">
            {GRAPH_NODES.map((node) => (
              <circle key={`${node.x}-${node.y}`} cx={node.x} cy={node.y} r={node.r} fill="none" stroke="currentColor" strokeDasharray="4 3" />
            ))}
          </svg>
        </div>

        <div className={SHOP_CARD}>
          <Words className="type-label block mb-3">{t('projects:ecommerce.categories')}</Words>
          <div className="space-y-1.5">
            {CATEGORIES.map((category) => (
              <span key={category} className={SHOP_CATEGORY}>
                <span className={`block w-4 h-4 rounded shrink-0 ${OUTLINE}`} />
                <Words className="text-body-small font-mono">{category}</Words>
                <Words className="ml-auto text-caption font-mono">{String(categoryCount(category))}</Words>
              </span>
            ))}
          </div>
        </div>

        <div className={SHOP_CARD}>
          <Words className="type-label block mb-3">{t('projects:ecommerce.priceRange')}</Words>
          <div className="space-y-3">
            {/* A faint, disabled slider: the browser draws it, so its line is exactly as tall as the demo's. */}
            <input type="range" max={1000} defaultValue={1000} className="w-full accent-primary-500 opacity-20" disabled />
            <div className="flex justify-between font-mono text-caption">
              <Words>$0</Words>
              <Words>$1000</Words>
            </div>
          </div>
        </div>

        <div className={SHOP_CARD}>
          <Words className="type-label block mb-3">{t('projects:ecommerce.sortBy')}</Words>
          <div className="space-y-1">
            {SORT_OPTION_KEYS.map((option) => (
              // Inline-block, as the demo's buttons are, so each sits on its line the same way.
              <span key={option.value} className={`inline-block ${SHOP_SORT}`}>
                <Words>{t(`projects:${option.labelKey}`)}</Words>
              </span>
            ))}
          </div>
        </div>

        <div className={`${SHOP_CARD} flex-1`}>
          <Words className="type-label block mb-2">{t('projects:ecommerce.urlState')}</Words>
          <code className="text-caption font-mono break-all block leading-relaxed">
            <Words>{pagePath(pathname)}</Words>
          </code>
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <Words className="font-mono text-caption">
            {t('projects:ecommerce.productsCount', { filtered: PRODUCT_TOTAL, total: PRODUCT_TOTAL })}
          </Words>
        </div>

        <div className={SHOP_TILES}>
          {FIRST_PAGE.map((name) => (
            <div key={name} className={SHOP_TILE}>
              <div className={`aspect-square rounded-lg mb-3 ${OUTLINE}`} />
              <Words className="block font-mono text-caption truncate">{name}</Words>
              <div className="flex items-center justify-between mt-1.5">
                <Words className="font-mono text-body-small font-medium">$000.00</Words>
                <Words className="font-mono text-caption uppercase">#000</Words>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-2 mt-4">
          {Array.from({ length: PAGES + 2 }, (_, i) => (
            <span key={i} className={`block ${SHOP_PAGE} ${OUTLINE}`} />
          ))}
        </div>
      </div>
    </div>
  )
}

export const EcommerceDemo = demoBlock('ecommerce', demoCode(() => import('../EcommerceWidget'), 'EcommerceWidget', true), EcommerceBlueprint)
