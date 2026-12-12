import { useId, useRef, useState, useEffect, useCallback, useMemo } from 'react'
import { Coffee, Image as ImageIcon, Shirt, Sticker, type LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useReveal } from '@/hooks/useReveal'
import { useBlock } from '@/content/ContentProvider'
import { CHOSEN, UNCHOSEN } from '@/components/ui/selection'
import { GalleryVariant } from '@/components/ui/effects/GalleryVariant'
import type { CaseStudyContent, CaseStudySettings } from '@norav/content-schema'
import type { MerchConfig } from '@/types'
import type { DemoProps } from './demo/DemoFrame'
import { Arrive } from './demo/Arrive'
import {
  CHIP,
  COLOR_KEYS,
  COLOR_VALUES,
  DEFAULT_CONFIG,
  DEMO_CARD,
  MERCH_FIELD,
  MERCH_JSON,
  MERCH_RIGHT,
  MERCH_SIZE,
  MERCH_STEP,
  PANEL,
  PRODUCTS,
  PRODUCT_TYPE_KEYS,
  PRODUCT_TYPE_VALUES,
  generateSKU,
  merchOutput,
} from './blueprints/layout'

// What the garment is dyed, not what the site is themed. A sweep that replaced
// hardcoded brand hexes with the accent token caught this one too, and the
// swatch labelled "Crimson Red" turned green when the palette did — while its
// neighbours, navy and forest, stayed put. Muted to sit with them.
const COLOR_HEXES = ['#1a1a1a', '#f0f0f0', '#7d1f2b', '#1e3a5f', '#2d5a3d']

/**
 * The icon stands in for a photograph. The one here was a T-shirt from
 * Unsplash: a third-party request in the middle of a case study about a
 * configurator, and a T-shirt no matter which product was selected.
 */
const ICONS: Record<string, LucideIcon> = {
  'T-Shirt': Shirt,
  'Hoodie': Shirt,
  'Mug': Coffee,
  'Poster': ImageIcon,
  'Sticker Pack': Sticker,
}

/** The JSON panel and its sizer share one cell: the panel is as tall as the whole order from the start. */
const CELL = { gridArea: '1 / 1' }

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function syntaxHighlight(json: string): string {
  const safe = escapeHtml(json)
  return safe
    .replace(/(&quot;.*?&quot;)\s*:/g, '<span class="text-primary-400">$1</span>:')
    .replace(/:\s*(&quot;.*?&quot;)/g, ': <span class="text-secondary-400">$1</span>')
    .replace(/:\s*(true)/g, ': <span class="text-primary-300">$1</span>')
    .replace(/:\s*(false)/g, ': <span class="text-tertiary-ink/55">$1</span>')
    .replace(/:\s*(\d+\.?\d*)/g, ': <span class="text-secondary-300">$1</span>')
}

/** The demo's body. Its words are the frame's (demo/DemoFrame.tsx), and its blueprint is blueprints/merch.tsx. */
export function AIMerchWidget({ onArrive }: DemoProps) {
  const block = useBlock<CaseStudyContent, CaseStudySettings>('merch')
  const { t } = useTranslation(['projects', 'common'])
  const sectionRef = useRef<HTMLDivElement>(null)
  const [config, setConfig] = useState<MerchConfig>(DEFAULT_CONFIG)
  const id = useId()
  const [displayedJson, setDisplayedJson] = useState('')
  const [changeCount, setChangeCount] = useState(0)

  const fullOutput = useMemo(() => merchOutput(config), [config])

  useReveal(sectionRef, '.merch-left, .merch-right')

  // Typing animation — isTyping is derived from the typed length instead of
  // being set synchronously inside the effect.
  const fullJson = useMemo(() => JSON.stringify(fullOutput, null, 2), [fullOutput])
  const isTyping = displayedJson !== fullJson

  useEffect(() => {
    let idx = 0
    const interval = setInterval(() => {
      idx = Math.min(idx + 4, fullJson.length)
      if (idx >= fullJson.length) clearInterval(interval)
      setDisplayedJson(fullJson.slice(0, idx))
    }, 6)

    return () => clearInterval(interval)
  }, [fullJson])

  const updateConfig = useCallback(
    <K extends keyof MerchConfig>(key: K, value: MerchConfig[K]) => {
      setConfig((prev) => ({ ...prev, [key]: value }))
      setChangeCount((c) => c + 1)
    },
    []
  )

  /**
   * Switching product is not an edit to a configuration, it is a different
   * configuration — so it does not add to the count, and it carries the size
   * across only when the new product has one by that name. A T-shirt in M
   * becoming a mug in M was how "medium mug" got into the SKU.
   */
  const selectProduct = useCallback((productType: string) => {
    setConfig((prev) => {
      const product = PRODUCTS[productType]
      if (!product) return { ...prev, productType }
      return {
        ...prev,
        productType,
        size: product.sizes.includes(prev.size) ? prev.size : product.defaultSize,
      }
    })
  }, [])

  const sizes = PRODUCTS[config.productType]?.sizes ?? []
  const ProductIcon = ICONS[config.productType] ?? Shirt
  const activeColorIdx = COLOR_VALUES.indexOf(config.color)
  const activeHex = activeColorIdx >= 0 ? COLOR_HEXES[activeColorIdx] : '#1a1a1a'

  if (!block) return null
  const { content, settings } = block
  const screenshots = content.screenshots.map((s) => s.image).filter(Boolean)

  return (
    <Arrive onArrive={onArrive}>
      <div ref={sectionRef} className={DEMO_CARD}>
        {/* Left — UI Constructor */}
        <div className={`${PANEL} merch-left`}>
          <div className="flex items-center gap-2 mb-2">
            <div className="w-3 h-3 rounded-full bg-primary-500/60" />
            <div className="w-3 h-3 rounded-full bg-tertiary-ink/15" />
            <div className="w-3 h-3 rounded-full bg-tertiary-ink/10" />
            <span className="ml-3 font-mono text-caption text-tertiary-ink/55">constructor.ui</span>
            <span className="ml-auto font-mono text-caption text-tertiary-ink/55">{changeCount} {t('common:labels.changes')}</span>
          </div>

          {/* Product Type */}
          <div>
            <span id={`${id}-type`} className="type-label block text-tertiary-ink/55 mb-2">
              {t('projects:merch.labels.productType')}
            </span>
            <div role="group" aria-labelledby={`${id}-type`} className="flex flex-wrap gap-2">
              {PRODUCT_TYPE_VALUES.map((type, i) => (
                <button
                  key={type}
                  onClick={() => selectProduct(type)}
                  aria-pressed={config.productType === type}
                  className={`${CHIP} transition-colors duration-quick ${
                    config.productType === type ? CHOSEN : UNCHOSEN
                  }`}
                >
                  {t(`projects:${PRODUCT_TYPE_KEYS[i]}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Color */}
          <div>
            <span id={`${id}-color`} className="type-label block text-tertiary-ink/55 mb-2">
              {t('projects:merch.labels.color')}
            </span>
            <div role="group" aria-labelledby={`${id}-color`} className="flex gap-2">
              {COLOR_VALUES.map((colorName, i) => (
                <button
                  key={colorName}
                  onClick={() => updateConfig('color', colorName)}
                  title={t(`projects:${COLOR_KEYS[i]}`)}
                  aria-pressed={config.color === colorName}
                  className={`w-8 h-8 rounded-full border-2 transition-[border-color,scale] duration-quick ease-arrive ${
                    config.color === colorName
                      ? 'border-secondary-500 scale-110'
                      : 'border-tertiary-ink/10 hover:border-tertiary-ink/30'
                  }`}
                  style={{ backgroundColor: COLOR_HEXES[i] }}
                />
              ))}
            </div>
            <span className="font-mono text-caption text-tertiary-ink/55 mt-1 block">
              {t(`projects:${COLOR_KEYS[COLOR_VALUES.indexOf(config.color)]}`)}
            </span>
          </div>

          {/* Size */}
          <div>
            <span id={`${id}-size`} className="type-label block text-tertiary-ink/55 mb-2">
              {t('projects:merch.labels.size')}
            </span>
            <div role="group" aria-labelledby={`${id}-size`} className="flex flex-wrap gap-1.5">
              {sizes.map((s) => (
                <button
                  key={s}
                  onClick={() => updateConfig('size', s)}
                  aria-pressed={config.size === s}
                  className={`${MERCH_SIZE} transition-colors duration-quick ${
                    config.size === s ? CHOSEN : UNCHOSEN
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Text */}
          <div>
            <label htmlFor={`${id}-text`} className="type-label block text-tertiary-ink/55 mb-2">
              {t('projects:merch.labels.customText')}
            </label>
            <input
              id={`${id}-text`}
              type="text"
              value={config.text}
              onChange={(e) => updateConfig('text', e.target.value)}
              maxLength={30}
              className={`${MERCH_FIELD} bg-tertiary-ink/5 border-tertiary-ink/10 text-tertiary-ink/80 focus:outline-none focus:border-primary-500/50 transition-colors`}
              placeholder={t('projects:merch.placeholder.enterText')}
            />
            <span className="font-mono text-caption text-tertiary-ink/55 mt-1 block">{config.text.length}/30</span>
          </div>

          {/* Quantity + Premium. On a phone the total takes its own line
              every time, rather than whenever the amount gets too long to
              fit, so pressing + never moves it. */}
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <div>
              <span id={`${id}-quantity`} className="type-label block text-tertiary-ink/55 mb-2">
                {t('projects:merch.labels.quantity')}
              </span>
              <div role="group" aria-labelledby={`${id}-quantity`} className="flex items-center gap-1">
                <button
                  onClick={() => updateConfig('quantity', Math.max(1, config.quantity - 1))}
                  className={`${MERCH_STEP} border-tertiary-ink/10 text-tertiary-ink/55 hover:border-tertiary-ink/20 transition-colors`}
                >
                  −
                </button>
                <span className="font-mono text-tertiary-ink/80 w-10 text-center text-body-large">{config.quantity}</span>
                <button
                  onClick={() => updateConfig('quantity', Math.min(99, config.quantity + 1))}
                  className={`${MERCH_STEP} border-tertiary-ink/10 text-tertiary-ink/55 hover:border-tertiary-ink/20 transition-colors`}
                >
                  +
                </button>
              </div>
            </div>

            <div>
              <label
                id={`${id}-premium-label`}
                htmlFor={`${id}-premium`}
                className="type-label block text-tertiary-ink/55 mb-2"
              >
                {t('projects:merch.labels.premium')}
              </label>
              <button
                id={`${id}-premium`}
                type="button"
                role="switch"
                aria-checked={config.premium}
                aria-labelledby={`${id}-premium-label`}
                onClick={() => updateConfig('premium', !config.premium)}
                className={`relative w-12 h-6 rounded-full transition-colors ${
                  config.premium ? 'bg-primary-500' : 'bg-tertiary-ink/10'
                }`}
              >
                <span
                  className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-tertiary-ink transition-transform duration-quick ease-arrive ${
                    config.premium ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Price preview */}
            <div className="ml-auto text-right basis-full sm:basis-auto">
              <span className="type-label text-secondary-300 block">{t('common:labels.total')}</span>
              <span className="font-mono text-heading-small text-secondary-300 font-black">
                ${(fullOutput.pricing.total).toFixed(2)}
              </span>
            </div>
          </div>

          {/* SKU preview */}
          <div className="flex items-center gap-3 pt-2 border-t border-tertiary-ink/5">
            <div className="w-12 h-12 rounded-lg border border-tertiary-ink/10 shrink-0 relative overflow-hidden">
              <div className="absolute inset-0" style={{ backgroundColor: activeHex }} />
              <ProductIcon
                className="absolute inset-0 m-auto w-6 h-6 text-tertiary-ink/80 mix-blend-difference"
                strokeWidth={1.5}
                aria-hidden
              />
            </div>
            <div>
              <span className="font-mono text-caption text-tertiary-ink/55 block">{t('common:labels.sku')}</span>
              <span className="font-mono text-caption text-tertiary-ink/60">{generateSKU(config)}</span>
            </div>
            <div className="ml-auto">
              <span className="font-mono text-caption text-tertiary-ink/55 block">{t('common:labels.delivery')}</span>
              <span className="font-mono text-caption text-tertiary-ink/60">{config.premium ? t('projects:merch.delivery.days3') : t('projects:merch.delivery.days7')}</span>
            </div>
          </div>
        </div>

        {/* Right — Live JSON */}
        <div className={`${MERCH_RIGHT} merch-right`}>
          <div className="flex items-center gap-2 mb-4">
            <div className="w-3 h-3 rounded-full bg-secondary-500/40" />
            <span className="font-mono text-caption text-tertiary-ink/55">output.json</span>
            <span
              className={`type-label ml-auto ${
                isTyping ? 'text-primary-400' : 'text-status-success/50'
              }`}
            >
              {isTyping ? t('common:status.syncing') : t('common:status.live')}
            </span>
          </div>

          <div className="grid overflow-auto max-h-[500px]">
            {/* The whole order, unseen, holds the panel at the height the typing ends at. */}
            <pre
              aria-hidden="true"
              className={`${MERCH_JSON} invisible`}
              style={CELL}
              dangerouslySetInnerHTML={{ __html: syntaxHighlight(fullJson) }}
            />
            <pre
              className={MERCH_JSON}
              style={CELL}
              dangerouslySetInnerHTML={{
                __html:
                  syntaxHighlight(displayedJson) +
                  (isTyping ? '<span class="animate-pulse text-primary-400">|</span>' : ''),
              }}
            />
          </div>

          {/* Line numbers gutter effect */}
          <div className="absolute left-0 top-14 bottom-0 w-8 bg-gradient-to-r from-tertiary-ink/[0.01] to-transparent pointer-events-none" />
        </div>
      </div>

      {screenshots.length > 0 && (
        <div className="mt-10">
          <GalleryVariant images={screenshots} variant={settings.galleryStyle} alt={content.title} />
        </div>
      )}
    </Arrive>
  )
}
