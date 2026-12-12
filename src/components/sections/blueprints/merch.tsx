import { useTranslation } from 'react-i18next'
import { demoBlock, demoCode } from '../demo/DemoFrame'
import { Dot, OUTLINE, WindowBar, Words } from './kit'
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
  generateSKU,
  merchOutput,
} from './layout'

const ORDER = JSON.stringify(merchOutput(DEFAULT_CONFIG), null, 2)

/** MerchForge as it opens: a T-shirt in the default colour and size, and the order it makes. */
export function MerchBlueprint() {
  const { t } = useTranslation(['projects', 'common'])
  const config = DEFAULT_CONFIG
  const product = PRODUCTS[config.productType]!

  return (
    <div className={DEMO_CARD}>
      <div className={PANEL}>
        <WindowBar name="constructor.ui">
          {/* Three text nodes, as the demo writes it: Chrome hyphenates one node differently, and at 320 px that's a third line. */}
          <Words className="ml-auto font-mono text-caption">
            {0} {t('common:labels.changes')}
          </Words>
        </WindowBar>

        <div>
          <Words className="type-label block mb-2">{t('projects:merch.labels.productType')}</Words>
          <div className="flex flex-wrap gap-2">
            {PRODUCT_TYPE_KEYS.map((key) => (
              <span key={key} className={`${CHIP} ${OUTLINE}`}>
                <Words>{t(`projects:${key}`)}</Words>
              </span>
            ))}
          </div>
        </div>

        <div>
          <Words className="type-label block mb-2">{t('projects:merch.labels.color')}</Words>
          <div className="flex gap-2">
            {COLOR_KEYS.map((key) => (
              <span key={key} className="block w-8 h-8 rounded-full border-2 border-dashed border-tertiary-ink/15" />
            ))}
          </div>
          <Words className="font-mono text-caption mt-1 block">
            {t(`projects:${COLOR_KEYS[COLOR_VALUES.indexOf(config.color)]}`)}
          </Words>
        </div>

        <div>
          <Words className="type-label block mb-2">{t('projects:merch.labels.size')}</Words>
          <div className="flex flex-wrap gap-1.5">
            {product.sizes.map((size) => (
              <span key={size} className={`${MERCH_SIZE} ${OUTLINE}`}>
                <Words>{size}</Words>
              </span>
            ))}
          </div>
        </div>

        <div>
          <Words className="type-label block mb-2">{t('projects:merch.labels.customText')}</Words>
          {/* Inline-block, as the demo's field is, so it sits on its line the same way. */}
          <span className={`inline-block ${MERCH_FIELD} ${OUTLINE}`}>
            <Words>{config.text}</Words>
          </span>
          <Words className="font-mono text-caption mt-1 block">{`${config.text.length}/30`}</Words>
        </div>

        <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
          <div>
            <Words className="type-label block mb-2">{t('projects:merch.labels.quantity')}</Words>
            <div className="flex items-center gap-1">
              <span className={`block ${MERCH_STEP} ${OUTLINE}`} />
              <Words className="font-mono w-10 text-center text-body-large">{String(config.quantity)}</Words>
              <span className={`block ${MERCH_STEP} ${OUTLINE}`} />
            </div>
          </div>

          <div>
            <Words className="type-label block mb-2">{t('projects:merch.labels.premium')}</Words>
            {/* An empty inline-block, like the switch, rests on the baseline. */}
            <span className={`relative inline-block w-12 h-6 rounded-full ${OUTLINE}`} />
          </div>

          <div className="ml-auto text-right basis-full sm:basis-auto">
            <Words className="type-label block">{t('common:labels.total')}</Words>
            <Words className="font-mono text-heading-small font-black">{`$${merchOutput(config).pricing.total.toFixed(2)}`}</Words>
          </div>
        </div>

        <div className="flex items-center gap-3 pt-2 border-t border-tertiary-ink/5">
          <span className={`block w-12 h-12 rounded-lg shrink-0 ${OUTLINE}`} />
          <div>
            <Words className="font-mono text-caption block">{t('common:labels.sku')}</Words>
            <Words className="font-mono text-caption">{generateSKU(config)}</Words>
          </div>
          <div className="ml-auto">
            <Words className="font-mono text-caption block">{t('common:labels.delivery')}</Words>
            <Words className="font-mono text-caption">{t('projects:merch.delivery.days7')}</Words>
          </div>
        </div>
      </div>

      <div className={MERCH_RIGHT}>
        <div className="flex items-center gap-2 mb-4">
          <Dot />
          <Words className="font-mono text-caption">output.json</Words>
          <Words className="type-label ml-auto">{t('common:status.live')}</Words>
        </div>
        <div className="grid overflow-hidden max-h-[500px]">
          <pre className={MERCH_JSON}>
            <Words>{ORDER}</Words>
          </pre>
        </div>
      </div>
    </div>
  )
}

export const MerchDemo = demoBlock('merch', demoCode(() => import('../AIMerchWidget'), 'AIMerchWidget'), MerchBlueprint)
