import { useId, useRef, useState, useEffect, useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router'
import { AnimatePresence } from 'framer-motion'
import { useReveal } from '@/hooks/useReveal'
import { useBlock } from '@/content/ContentProvider'
import { GalleryVariant } from '@/components/ui/effects/GalleryVariant'
import type { CaseStudyContent, CaseStudySettings } from '@norav/content-schema'
import type { FilterState, Product } from '@/types'
import { ProductDetailModal } from './ProductDetailModal'
import { originOf } from '@/lib/motion'
import type { ModalOrigin } from '@/components/ui/ModalShell'
import { CHOSEN, UNCHOSEN } from '@/components/ui/selection'
import type { DemoProps } from './demo/DemoFrame'
import { Arrive } from './demo/Arrive'
import {
  CATEGORIES,
  FILTER_GRAPH_VIEWBOX,
  ITEMS_PER_PAGE,
  PRODUCT_ART,
  PRODUCT_NAMES,
  SHOP_CARD,
  SHOP_CATEGORY,
  SHOP_GRID,
  SHOP_PAGE,
  SHOP_SIDEBAR,
  SHOP_SORT,
  SHOP_TILE,
  SHOP_TILES,
  SORT_OPTION_KEYS,
  SUBCATEGORIES,
  categoryCount,
  pagePath,
} from './blueprints/layout'


const MOCK_PRODUCTS: Product[] = (() => {
  const products: Product[] = []
  let id = 1
  CATEGORIES.forEach((cat) => {
    const subs = SUBCATEGORIES[cat]!
    subs.forEach((sub) => {
      const names = PRODUCT_NAMES[sub]!
      names.forEach((name) => {
        const basePrice = cat === 'Electronics' ? 200 : cat === 'Clothing' ? 40 : cat === 'Home' ? 60 : 30
        products.push({
          id: id++,
          name,
          category: cat,
          subcategory: sub,
          price: Math.round((basePrice + Math.random() * basePrice * 3) * 100) / 100,
          image: `https://picsum.photos/seed/product${id}/200/200`,
        })
      })
    })
  })
  return products
})()

function parseFiltersFromURL(): FilterState {
  const params = new URLSearchParams(window.location.search)
  return {
    categories: params.get('cat')?.split(',').filter(Boolean) ?? [],
    priceRange: [
      Number(params.get('pmin') ?? 0),
      Number(params.get('pmax') ?? 1000),
    ],
    sortBy: params.get('sort') ?? 'price-asc',
  }
}

function filtersToParams(filters: FilterState): string {
  const params = new URLSearchParams()
  if (filters.categories.length > 0) params.set('cat', filters.categories.join(','))
  if (filters.priceRange[0] > 0) params.set('pmin', String(filters.priceRange[0]))
  if (filters.priceRange[1] < 1000) params.set('pmax', String(filters.priceRange[1]))
  if (filters.sortBy !== 'price-asc') params.set('sort', filters.sortBy)
  const str = params.toString()
  return str ? `?${str}` : ''
}

/** Idle edges and nodes in the ink; what a set filter reaches in the secondary green, the live state (D5). */
const INK = 'var(--color-tertiary-ink)'
const LIVE = 'var(--color-secondary-500)'

function GraphNode({ x, y, r = 18, label, size = 8, on }: { x: number; y: number; r?: number; label: string; size?: number; on: boolean }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={on ? LIVE : INK} fillOpacity={on ? 0.18 : 0.04} stroke={on ? LIVE : INK} strokeOpacity={on ? 0.9 : 0.25} strokeWidth="1" />
      <text x={x} y={y + 4} textAnchor="middle" fill={INK} fillOpacity={on ? 1 : 0.6} fontSize={size} fontFamily="var(--font-mono)">{label}</text>
    </>
  )
}

function GraphEdge({ from, to, on }: { from: [number, number]; to: [number, number]; on: boolean }) {
  return <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={on ? LIVE : INK} strokeOpacity={on ? 0.6 : 0.15} strokeWidth="1" strokeDasharray={on ? undefined : '4 2'} />
}

function FilterGraph({ filters }: { filters: FilterState }) {
  const hasCat = filters.categories.length > 0
  const hasPrice = filters.priceRange[0] > 0 || filters.priceRange[1] < 1000
  const hasSort = filters.sortBy !== 'price-asc'

  return (
    <svg viewBox={FILTER_GRAPH_VIEWBOX} className="w-full" aria-hidden="true">
      <GraphEdge from={[68, 30]} to={[132, 30]} on={hasCat} />
      <GraphEdge from={[168, 30]} to={[228, 30]} on={hasSort} />
      <GraphEdge from={[55, 48]} to={[88, 80]} on={hasPrice} />
      <GraphEdge from={[115, 82]} to={[178, 95]} on={hasPrice} />
      <GraphEdge from={[155, 48]} to={[188, 78]} on={hasCat} />
      <GraphEdge from={[238, 45]} to={[212, 78]} on={hasSort} />

      <GraphNode x={50} y={30} label="CAT" on={hasCat} />
      <GraphNode x={150} y={30} label="SUB" on={hasCat} />
      <GraphNode x={250} y={30} label="SORT" on={hasSort} />
      <GraphNode x={100} y={95} label="PRICE" size={7} on={hasPrice} />
      <GraphNode x={200} y={95} r={22} label="RESULT" size={7} on={hasCat || hasPrice || hasSort} />
    </svg>
  )
}

/** The demo's body. Its words are the frame's (demo/DemoFrame.tsx), and its blueprint is blueprints/ecommerce.tsx. */
export function EcommerceWidget({ onArrive }: DemoProps) {
  const block = useBlock<CaseStudyContent, CaseStudySettings>('ecommerce')
  const { t } = useTranslation('projects')
  const { pathname } = useLocation()
  const sectionRef = useRef<HTMLDivElement>(null)
  const id = useId()
  const [filters, setFilters] = useState<FilterState>(parseFiltersFromURL)
  const [page, setPage] = useState(0)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  // Where the card was clicked — the modal grows out of that point.
  const [modalOrigin, setModalOrigin] = useState<ModalOrigin | null>(null)

  useReveal(sectionRef, '.ecom-sidebar, .ecom-grid')

  // URL sync
  useEffect(() => {
    const newUrl = window.location.pathname + filtersToParams(filters) + window.location.hash
    window.history.replaceState(window.history.state, '', newUrl)
  }, [filters])

  const toggleCategory = useCallback((cat: string) => {
    setPage(0)
    setFilters((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }))
  }, [])

  const availableSubcategories = useMemo(() => {
    if (filters.categories.length === 0) return Object.values(SUBCATEGORIES).flat()
    return filters.categories.flatMap((cat) => SUBCATEGORIES[cat] ?? [])
  }, [filters.categories])

  const filteredProducts = useMemo(() => {
    let products = [...MOCK_PRODUCTS]

    if (filters.categories.length > 0) {
      products = products.filter((p) => filters.categories.includes(p.category))
    }

    products = products.filter(
      (p) => p.price >= filters.priceRange[0] && p.price <= filters.priceRange[1]
    )

    switch (filters.sortBy) {
      case 'price-asc':
        products.sort((a, b) => a.price - b.price)
        break
      case 'price-desc':
        products.sort((a, b) => b.price - a.price)
        break
      case 'name-asc':
        products.sort((a, b) => a.name.localeCompare(b.name))
        break
    }

    return products
  }, [filters])

  const totalPages = Math.ceil(filteredProducts.length / ITEMS_PER_PAGE)
  const paginatedProducts = filteredProducts.slice(page * ITEMS_PER_PAGE, (page + 1) * ITEMS_PER_PAGE)

  if (!block) return null
  const { content, settings } = block
  const screenshots = content.screenshots.map((s) => s.image).filter(Boolean)

  return (
    <Arrive onArrive={onArrive}>
      <div ref={sectionRef} className={SHOP_GRID}>
        {/* Sidebar */}
        <div className={`${SHOP_SIDEBAR} ecom-sidebar`}>
          {/* Dependency Graph */}
          <div className={SHOP_CARD}>
            <p className="type-label text-tertiary-ink/55 mb-3">
              {t('projects:ecommerce.filterDependencyGraph')}
            </p>
            <FilterGraph filters={filters} />
          </div>

          {/* Category filter */}
          <div className={SHOP_CARD}>
            <p id={`${id}-categories`} className="type-label text-tertiary-ink/55 mb-3">
              {t('projects:ecommerce.categories')}
            </p>
            <div role="group" aria-labelledby={`${id}-categories`} className="space-y-1.5">
              {CATEGORIES.map((cat) => {
                const isActive = filters.categories.includes(cat)
                const count = categoryCount(cat)
                return (
                  <button
                    key={cat}
                    onClick={() => toggleCategory(cat)}
                    aria-pressed={isActive}
                    className={`${SHOP_CATEGORY} group text-left`}
                  >
                    <div
                      className={`w-4 h-4 rounded border shrink-0 transition-colors duration-quick flex items-center justify-center ${
                        isActive
                          ? 'border-tertiary-ink bg-tertiary-ink'
                          : 'border-tertiary-ink/20 group-hover:border-tertiary-ink/40'
                      }`}
                    >
                      {isActive && (
                        <svg viewBox="0 0 12 12" className="w-2.5 h-2.5 text-tertiary-bg" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                          <path d="M2 6l3 3 5-5" />
                        </svg>
                      )}
                    </div>
                    <span className={`text-body-small ${isActive ? 'text-tertiary-ink' : 'text-tertiary-ink/60'}`}>
                      {cat}
                    </span>
                    <span className="ml-auto text-caption font-mono text-tertiary-ink/55">{count}</span>
                  </button>
                )
              })}
            </div>
            {filters.categories.length > 0 && (
              <div className="mt-3 pt-3 border-t border-tertiary-ink/5">
                <div className="flex flex-wrap gap-1">
                  {availableSubcategories.map((sub) => (
                    <span key={sub} className="case-study-pill py-0.5 text-caption text-tertiary-muted">
                      {sub}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Price range */}
          <div className={SHOP_CARD}>
            <p id={`${id}-price`} className="type-label text-tertiary-ink/55 mb-3">
              {t('projects:ecommerce.priceRange')}
            </p>
            <div className="space-y-3">
              <input
                type="range"
                min="0"
                max="1000"
                step="10"
                value={filters.priceRange[1]}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    priceRange: [prev.priceRange[0], Number(e.target.value)],
                  }))
                }
                aria-labelledby={`${id}-price`}
                aria-valuetext={`$${filters.priceRange[1]}`}
                className="w-full accent-tertiary-ink"
              />
              <div className="flex justify-between font-mono text-caption text-tertiary-ink/55">
                <span>${filters.priceRange[0]}</span>
                <span>${filters.priceRange[1]}</span>
              </div>
            </div>
          </div>

          {/* Sort */}
          <div className={SHOP_CARD}>
            <p id={`${id}-sort`} className="type-label text-tertiary-ink/55 mb-3">
              {t('projects:ecommerce.sortBy')}
            </p>
            <div role="group" aria-labelledby={`${id}-sort`} className="space-y-1">
              {SORT_OPTION_KEYS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => { setPage(0); setFilters((prev) => ({ ...prev, sortBy: opt.value })) }}
                  aria-pressed={filters.sortBy === opt.value}
                  className={`${SHOP_SORT} transition-colors duration-quick ${
                    filters.sortBy === opt.value
                      ? 'text-tertiary-ink bg-tertiary-ink/[0.08]'
                      : 'text-tertiary-ink/55 hover:text-tertiary-ink/80 hover:bg-tertiary-ink/[0.04]'
                  }`}
                >
                  {t(`projects:${opt.labelKey}`)}
                </button>
              ))}
            </div>
          </div>

          {/* URL params display */}
          <div className={`${SHOP_CARD} flex-1`}>
            <p className="type-label text-tertiary-ink/55 mb-2">
              {t('projects:ecommerce.urlState')}
            </p>
            <code className="text-caption font-mono text-secondary-400 break-all block leading-relaxed">
              {pagePath(pathname)}{filtersToParams(filters)}
            </code>
          </div>
        </div>

        {/* Product Grid */}
        <div className="ecom-grid">
          {/* Header row */}
          <div className="flex items-center justify-between mb-4">
            <span className="text-caption text-tertiary-muted">
              {t('projects:ecommerce.productsCount', { filtered: filteredProducts.length, total: MOCK_PRODUCTS.length })}
            </span>
            {filters.categories.length > 0 && (
              <button
                onClick={() => { setPage(0); setFilters((prev) => ({ ...prev, categories: [] })) }}
                className="text-caption font-semibold text-primary-500 hover:text-primary-400 transition-colors duration-quick"
              >
                {t('buttons.clearFilters')}
              </button>
            )}
          </div>

          <div>
            <div className={SHOP_TILES}>
              {paginatedProducts.map((product) => (
                <div
                  key={product.id}
                  role="button"
                  tabIndex={0}
                  onClick={(e) => {
                    setModalOrigin(originOf(e))
                    setSelectedProduct(product)
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' && e.key !== ' ') return
                    e.preventDefault()
                    e.currentTarget.click()
                  }}
                  className={`press ${SHOP_TILE} group cursor-pointer hover:-translate-y-0.5 transition-transform`}
                >
                  <div
                    className={`aspect-square rounded-lg mb-3 flex flex-col items-center justify-center gap-1 ${PRODUCT_ART}`}
                  >
                    <span className="type-label text-tertiary-ink/55">
                      {product.category}
                    </span>
                    <span className="font-mono text-caption text-tertiary-ink/55 group-hover:text-tertiary-ink/70 transition-colors">
                      {product.subcategory}
                    </span>
                  </div>
                  <p className="text-caption text-tertiary-ink truncate" title={product.name}>
                    {product.name}
                  </p>
                  <div className="flex items-center justify-between mt-1.5">
                    <span className="font-mono text-body-small font-medium text-tertiary-ink tabular-nums">
                      ${product.price.toFixed(2)}
                    </span>
                    <span className="font-mono text-caption text-tertiary-ink/55 uppercase">
                      #{String(product.id).padStart(3, '0')}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {filteredProducts.length === 0 && (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <span className="font-mono text-body-small text-tertiary-ink/55">{t('projects:ecommerce.noProducts')}</span>
                <button
                  onClick={() => setFilters({ categories: [], priceRange: [0, 1000], sortBy: 'price-asc' })}
                  className="text-caption font-semibold text-primary-500 hover:text-primary-400 mt-2 transition-colors duration-quick"
                >
                  {t('buttons.resetAll')}
                </button>
              </div>
            )}
          </div>

          {/* Pagination — always visible below scroll area */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                aria-label={t('projects:ecommerce.page.previous')}
                className={`${SHOP_PAGE} border-tertiary-ink/10 flex items-center justify-center font-mono text-caption text-tertiary-ink/55 hover:text-tertiary-ink/70 hover:border-tertiary-ink/20 transition-[color,background-color,border-color,opacity] duration-quick disabled:opacity-20 disabled:pointer-events-none`}
              >
                &lt;
              </button>
              {Array.from({ length: totalPages }, (_, i) => (
                <button
                  key={i}
                  onClick={() => setPage(i)}
                  aria-current={page === i ? 'page' : undefined}
                  className={`${SHOP_PAGE} flex items-center justify-center font-mono text-caption transition-colors duration-quick ${
                    page === i ? CHOSEN : UNCHOSEN
                  }`}
                >
                  {i + 1}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                disabled={page === totalPages - 1}
                aria-label={t('projects:ecommerce.page.next')}
                className={`${SHOP_PAGE} border-tertiary-ink/10 flex items-center justify-center font-mono text-caption text-tertiary-ink/55 hover:text-tertiary-ink/70 hover:border-tertiary-ink/20 transition-[color,background-color,border-color,opacity] duration-quick disabled:opacity-20 disabled:pointer-events-none`}
              >
                &gt;
              </button>
            </div>
          )}
        </div>
      </div>

      {screenshots.length > 0 && (
        <div className="mt-10">
          <GalleryVariant images={screenshots} variant={settings.galleryStyle} alt={content.title} />
        </div>
      )}
      <AnimatePresence>
        {selectedProduct && (
          <ProductDetailModal
            product={selectedProduct}
            origin={modalOrigin}
            onClose={() => setSelectedProduct(null)}
          />
        )}
      </AnimatePresence>
    </Arrive>
  )
}
