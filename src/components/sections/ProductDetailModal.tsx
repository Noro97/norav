import { useId, useState, useEffect, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { motion, AnimatePresence } from 'framer-motion'
import confetti from 'canvas-confetti'
import { motion as motionTokens } from '@norav/design-tokens'
import type { Product } from '@/types'
import { readToken } from '@/content/theme'
import { PRODUCT_ART } from './blueprints/layout'
import { ModalShell, type ModalOrigin } from '@/components/ui/ModalShell'
import { BUTTON_OUTLINE, BUTTON_PRIMARY } from '@/components/ui/button'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { ARRIVE, SPRING } from '@/lib/motion'

type Step = 'detail' | 'checkout' | 'confirmation'

const STEP_LIST: Step[] = ['detail', 'checkout', 'confirmation']

const DESCRIPTIONS: Record<string, string[]> = {
  Electronics: [
    'Cutting-edge technology with premium build quality and seamless performance for everyday use.',
    'Next-generation hardware featuring advanced sensors, fast processing, and all-day battery life.',
    'Precision-engineered with sleek design, intuitive controls, and industry-leading specifications.',
  ],
  Clothing: [
    'Crafted from premium fabrics with a tailored fit for comfort and style in any setting.',
    'Breathable, durable materials with modern cuts designed for both casual and active lifestyles.',
    'Timeless design meets functional performance — versatile enough for work, travel, or weekends.',
  ],
  Home: [
    'Thoughtfully designed to elevate your living space with both form and function.',
    'Built with quality materials for lasting durability and effortless everyday use.',
    'A blend of modern aesthetics and practical engineering for the contemporary home.',
  ],
  Sports: [
    'Professional-grade gear engineered for peak performance and maximum durability.',
    'Lightweight, ergonomic design built to withstand intense training and competition.',
    'High-performance equipment that meets the demands of serious athletes and weekend warriors alike.',
  ],
}

function getMockDescription(product: Product): string {
  const templates = DESCRIPTIONS[product.category] ?? DESCRIPTIONS.Electronics!
  return templates[product.id % templates.length]!
}

function getMockRating(product: Product): number {
  return 3.5 + ((product.id * 7) % 15) / 10
}

function getMockStock(product: Product): number {
  return ((product.id * 13) % 50) + 1
}

function getMockOrderId(product: Product): string {
  return `ORD-${String((product.id * 1337) % 99999).padStart(5, '0')}`
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => {
        const fill = Math.min(1, Math.max(0, rating - i))
        return (
          <svg key={i} width="14" height="14" viewBox="0 0 24 24" fill="none">
            <defs>
              <linearGradient id={`star-fill-${i}`}>
                <stop offset={`${fill * 100}%`} stopColor="var(--color-secondary-500)" />
                <stop offset={`${fill * 100}%`} stopColor="var(--color-tertiary-ink)" stopOpacity="0.1" />
              </linearGradient>
            </defs>
            <path
              d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
              fill={`url(#star-fill-${i})`}
              stroke="var(--color-secondary-500)"
              strokeWidth="1"
              strokeOpacity="0.4"
            />
          </svg>
        )
      })}
      <span className="ml-1.5 font-mono text-caption text-tertiary-ink/55">
        {rating.toFixed(1)}
      </span>
    </div>
  )
}

function StepIndicator({ current }: { current: Step }) {
  const { t } = useTranslation(['projects'])
  const stepIndex = STEP_LIST.indexOf(current)
  const labels = [
    t('projects:ecommerce.modal.stepDetails'),
    t('projects:ecommerce.modal.stepPayment'),
    t('projects:ecommerce.modal.stepDone'),
  ]

  return (
    <div className="flex items-center justify-center gap-1 mb-6">
      {STEP_LIST.map((s, i) => (
        <div key={s} className="flex items-center gap-1">
          <div className="flex flex-col items-center gap-1">
            <div
              className={`w-2.5 h-2.5 rounded-full border transition-colors duration-quick ${
                i <= stepIndex
                  ? 'bg-tertiary-ink border-tertiary-ink'
                  : 'bg-tertiary-ink/5 border-tertiary-ink/10'
              }`}
            />
            <span className={`font-mono text-caption tracking-wider uppercase ${
              i <= stepIndex ? 'text-tertiary-ink' : 'text-tertiary-ink/55'
            }`}>
              {labels[i]}
            </span>
          </div>
          {i < STEP_LIST.length - 1 && (
            <div
              className={`w-12 h-px mb-3.5 transition-colors duration-quick ${
                i < stepIndex ? 'bg-tertiary-ink/40' : 'bg-tertiary-ink/8'
              }`}
            />
          )}
        </div>
      ))}
    </div>
  )
}

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? 200 : -200,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -200 : 200,
    opacity: 0,
  }),
}

function formatCardNumber(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 16)
  return digits.replace(/(.{4})/g, '$1 ').trim()
}

function formatExpiry(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4)
  if (digits.length > 2) return `${digits.slice(0, 2)}/${digits.slice(2)}`
  return digits
}

/**
 * The ink and the second colour as hex, read when the burst fires: coral is for
 * actions only (D5), and a burst isn't one.
 *
 * canvas-confetti parses a colour string itself, keeping only hex digits and
 * reading six from the front, so `var(--color-primary-500)` came out as
 * `#aca500` whatever the palette. The physical `cyan` scale is read because
 * it is what sits on :root: the `secondary` roles are `@theme inline` and have no
 * custom property to read. The fallbacks are the shipped palette.
 */
function burstColours(): string[] {
  return [
    readToken('--color-cyan-500', '#6fd08c'),
    readToken('--color-cyan-400', '#a6d7b4'),
    readToken('--color-cyan-300', '#d0ead8'),
    readToken('--color-cyan-700', '#2a8144'),
  ]
}

/** A checkout field. Focus shows the site's ring, and the border answers too. */
const FIELD =
  'w-full bg-tertiary-ink/[0.03] border border-tertiary-ink/[0.08] rounded-lg px-3 py-2.5 font-mono text-body-small text-tertiary-ink/80 placeholder:text-tertiary-ink/55 focus:border-primary-500/40 transition-colors'

interface Props {
  product: Product
  onClose: () => void
  /** Where the reader clicked to open this — the panel grows out of it. */
  origin?: ModalOrigin | null
}

export function ProductDetailModal({ product, onClose, origin }: Props) {
  const { t } = useTranslation(['projects', 'common'])
  const id = useId()
  const [step, setStep] = useState<Step>('detail')
  const [direction, setDirection] = useState(1)
  const [quantity, setQuantity] = useState(1)
  const [form, setForm] = useState({
    cardNumber: '',
    cardName: '',
    expiry: '',
    cvv: '',
  })
  const [isProcessing, setIsProcessing] = useState(false)
  const reduceMotion = useReducedMotion()

  const rating = getMockRating(product)
  const stock = getMockStock(product)
  const description = getMockDescription(product)
  const total = (product.price * quantity).toFixed(2)

  const goTo = useCallback((target: Step) => {
    const currentIdx = STEP_LIST.indexOf(step)
    const targetIdx = STEP_LIST.indexOf(target)
    setDirection(targetIdx > currentIdx ? 1 : -1)
    setStep(target)
  }, [step])

  const handleAddToCart = useCallback(() => {
    if (!reduceMotion) {
      confetti({
        particleCount: 30,
        spread: 50,
        origin: { x: 0.5, y: 0.6 },
        colors: burstColours(),
        ticks: 150,
        gravity: 1.2,
        decay: 0.94,
        startVelocity: 20,
        shapes: ['circle'],
      })
    }
    setTimeout(onClose, 600)
  }, [onClose, reduceMotion])

  const handlePay = useCallback(() => {
    setIsProcessing(true)
    setTimeout(() => {
      setIsProcessing(false)
      goTo('confirmation')
    }, 1500)
  }, [goTo])

  const isFormValid = form.cardNumber.replace(/\s/g, '').length === 16
    && form.cardName.trim().length > 0
    && form.expiry.length === 5
    && form.cvv.length === 3

  return (
    <ModalShell
      onClose={onClose}
      label={product.name}
      origin={origin}
      panelClassName="max-w-lg w-full rounded-lg border border-tertiary-line bg-tertiary-card overflow-hidden max-h-[90vh] flex flex-col"
    >

      <div className="p-5 md:p-6 overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-caption text-tertiary-ink/55 uppercase tracking-[0.15em]">
              #{String(product.id).padStart(3, '0')}
            </span>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-tertiary-ink/[0.08] bg-tertiary-ink/[0.03] flex items-center justify-center text-tertiary-ink/55 hover:text-tertiary-ink/60 hover:border-tertiary-ink/15 transition-colors duration-quick"
            aria-label="Close"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 6 6 18" /><path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Step indicator */}
        <StepIndicator current={step} />

        {/* Step content */}
        <div className="overflow-hidden">
          <AnimatePresence mode="wait" custom={direction}>
            {step === 'detail' && (
              <motion.div
                key="detail"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={SPRING.settle}
              >
                {/* Product gradient area */}
                <div className={`aspect-[5/2] rounded-lg mb-4 flex flex-col items-center justify-center gap-1 ${PRODUCT_ART}`}>
                  <span className="font-mono text-caption text-tertiary-ink/55 uppercase tracking-wider">
                    {product.category}
                  </span>
                  <span className="font-mono text-body-small text-tertiary-ink/50">
                    {product.subcategory}
                  </span>
                </div>

                {/* Product info */}
                <h3 className="font-mono text-body-large text-tertiary-ink/90 font-medium">
                  {product.name}
                </h3>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="font-mono text-heading-small font-medium text-tertiary-ink tabular-nums">
                    ${product.price.toFixed(2)}
                  </span>
                  <span className={`font-mono text-caption px-2 py-0.5 rounded-full ${
                    stock > 10
                      ? 'text-status-success/80 bg-status-success/10 border border-status-success/20'
                      : stock > 0
                        ? 'text-status-warning/80 bg-status-warning/10 border border-status-warning/20'
                        : 'text-status-danger/80 bg-status-danger/10 border border-status-danger/20'
                  }`}>
                    {stock > 10
                      ? t('projects:ecommerce.modal.inStock', { count: stock })
                      : stock > 0
                        ? t('projects:ecommerce.modal.lowStock', { count: stock })
                        : t('projects:ecommerce.modal.outOfStock')}
                  </span>
                </div>

                {/* Rating */}
                <div className="mt-3">
                  <StarRating rating={rating} />
                </div>

                {/* Description */}
                <p className="mt-3 font-mono text-caption text-tertiary-ink/55 leading-relaxed">
                  {description}
                </p>

                {/* Quantity */}
                <div className="mt-5 flex items-center gap-3">
                  <span className="font-mono text-caption text-tertiary-ink/55 uppercase tracking-wider">
                    {t('projects:ecommerce.modal.quantity')}
                  </span>
                  <div className="flex items-center gap-0">
                    <button
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="w-8 h-8 rounded-l-lg border border-tertiary-ink/[0.08] bg-tertiary-ink/[0.03] flex items-center justify-center text-tertiary-ink/55 hover:text-tertiary-ink/60 hover:bg-tertiary-ink/[0.06] transition-colors duration-quick font-mono text-body-small"
                    >
                      -
                    </button>
                    <div className="w-10 h-8 border-y border-tertiary-ink/[0.08] bg-tertiary-ink/[0.02] flex items-center justify-center font-mono text-body-small text-tertiary-ink/70">
                      {quantity}
                    </div>
                    <button
                      onClick={() => setQuantity((q) => Math.min(stock, q + 1))}
                      className="w-8 h-8 rounded-r-lg border border-tertiary-ink/[0.08] bg-tertiary-ink/[0.03] flex items-center justify-center text-tertiary-ink/55 hover:text-tertiary-ink/60 hover:bg-tertiary-ink/[0.06] transition-colors duration-quick font-mono text-body-small"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-5 flex gap-3">
                  <button
                    onClick={handleAddToCart}
                    className={`${BUTTON_OUTLINE} flex-1 justify-center`}
                  >
                    {t('projects:ecommerce.modal.addToCart')}
                  </button>
                  <button
                    onClick={() => goTo('checkout')}
                    className={`${BUTTON_PRIMARY} flex-1 justify-center`}
                  >
                    {t('projects:ecommerce.modal.buyNow')}
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'checkout' && (
              <motion.div
                key="checkout"
                custom={direction}
                variants={slideVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={SPRING.settle}
              >
                {/* Order summary */}
                <div className="rounded-lg border border-tertiary-ink/[0.06] bg-tertiary-ink/[0.02] p-3 mb-5">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-mono text-caption text-tertiary-ink/70">{product.name}</span>
                      <span className="font-mono text-caption text-tertiary-ink/55 ml-2">x{quantity}</span>
                    </div>
                    <span className="font-mono text-body-small text-tertiary-ink font-medium tabular-nums">${total}</span>
                  </div>
                </div>

                {/* Payment form */}
                <div className="space-y-3">
                  <div>
                    <label htmlFor={`${id}-card`} className="block font-mono text-caption text-tertiary-ink/55 uppercase tracking-wider mb-1.5">
                      {t('projects:ecommerce.modal.cardNumber')}
                    </label>
                    <input
                      type="text"
                      id={`${id}-card`}
                      value={form.cardNumber}
                      onChange={(e) => setForm((f) => ({ ...f, cardNumber: formatCardNumber(e.target.value) }))}
                      placeholder="0000 0000 0000 0000"
                      maxLength={19}
                      className={FIELD}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${id}-name`} className="block font-mono text-caption text-tertiary-ink/55 uppercase tracking-wider mb-1.5">
                      {t('projects:ecommerce.modal.cardName')}
                    </label>
                    <input
                      type="text"
                      id={`${id}-name`}
                      value={form.cardName}
                      onChange={(e) => setForm((f) => ({ ...f, cardName: e.target.value }))}
                      placeholder="John Doe"
                      className={FIELD}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor={`${id}-expiry`} className="block font-mono text-caption text-tertiary-ink/55 uppercase tracking-wider mb-1.5">
                        {t('projects:ecommerce.modal.expiry')}
                      </label>
                      <input
                        type="text"
                        id={`${id}-expiry`}
                      value={form.expiry}
                        onChange={(e) => setForm((f) => ({ ...f, expiry: formatExpiry(e.target.value) }))}
                        placeholder="MM/YY"
                        maxLength={5}
                        className={FIELD}
                      />
                    </div>
                    <div>
                      <label htmlFor={`${id}-cvv`} className="block font-mono text-caption text-tertiary-ink/55 uppercase tracking-wider mb-1.5">
                        {t('projects:ecommerce.modal.cvv')}
                      </label>
                      <input
                        type="password"
                        id={`${id}-cvv`}
                      value={form.cvv}
                        onChange={(e) => setForm((f) => ({ ...f, cvv: e.target.value.replace(/\D/g, '').slice(0, 3) }))}
                        placeholder="***"
                        maxLength={3}
                        className={FIELD}
                      />
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="mt-5 flex gap-3">
                  <button
                    onClick={() => goTo('detail')}
                    className={`${BUTTON_OUTLINE} gap-1.5`}
                  >
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m15 18-6-6 6-6" />
                    </svg>
                    {t('projects:ecommerce.modal.back')}
                  </button>
                  <button
                    onClick={handlePay}
                    disabled={!isFormValid || isProcessing}
                    className={`${BUTTON_PRIMARY} flex-1 justify-center gap-2 disabled:opacity-40 disabled:pointer-events-none`}
                  >
                    {isProcessing ? (
                      <>
                        <svg className="animate-spin w-3.5 h-3.5" viewBox="0 0 24 24" fill="none">
                          <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" strokeOpacity="0.3" />
                          <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                        </svg>
                        {t('projects:ecommerce.modal.processing')}
                      </>
                    ) : (
                      t('projects:ecommerce.modal.payNow', { total })
                    )}
                  </button>
                </div>
              </motion.div>
            )}

            {step === 'confirmation' && (
              <ConfirmationStep product={product} quantity={quantity} total={total} onClose={onClose} />
            )}
          </AnimatePresence>
        </div>
      </div>
    </ModalShell>
  )
}

function ConfirmationStep({
  product,
  quantity,
  total,
  onClose,
}: {
  product: Product
  quantity: number
  total: string
  onClose: () => void
}) {
  const { t } = useTranslation(['projects'])
  const orderId = getMockOrderId(product)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    if (reduceMotion) return
    confetti({
      particleCount: 80,
      spread: 70,
      origin: { x: 0.5, y: 0.4 },
      colors: burstColours(),
      ticks: 200,
      gravity: 1.2,
      decay: 0.94,
      startVelocity: 30,
      shapes: ['circle'],
    })
  }, [reduceMotion])

  return (
    <motion.div
      key="confirmation"
      custom={1}
      variants={slideVariants}
      initial="enter"
      animate="center"
      exit="exit"
      transition={SPRING.settle}
      className="flex flex-col items-center text-center"
    >
      {/* Animated checkmark */}
      <div className="w-16 h-16 rounded-full border-2 border-status-success/40 bg-status-success/10 flex items-center justify-center mb-4">
        <motion.svg
          width="28"
          height="28"
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--color-status-success)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <motion.path
            d="M5 13l4 4L19 7"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: motionTokens.duration.slow / 1000, delay: motionTokens.duration.quick / 1000, ease: ARRIVE }}
          />
        </motion.svg>
      </div>

      <h3 className="font-mono text-body-large text-tertiary-ink/90 font-medium">
        {t('projects:ecommerce.modal.orderConfirmed')}
      </h3>
      <p className="font-mono text-caption text-tertiary-ink/55 mt-1 tracking-wider">
        {t('projects:ecommerce.modal.orderId', { id: orderId })}
      </p>

      {/* Order summary */}
      <div className="w-full rounded-lg border border-tertiary-ink/[0.06] bg-tertiary-ink/[0.02] p-3 mt-5">
        <div className="flex items-center justify-between">
          <div className="text-left">
            <span className="font-mono text-caption text-tertiary-ink/70 block">{product.name}</span>
            <span className="font-mono text-caption text-tertiary-ink/55">
              {quantity} {t('projects:ecommerce.modal.items', { count: quantity })}
            </span>
          </div>
          <span className="font-mono text-body-small text-tertiary-ink font-medium tabular-nums">${total}</span>
        </div>
      </div>

      <p className="font-mono text-caption text-tertiary-ink/55 mt-4">
        {t('projects:ecommerce.modal.thankYou')}
      </p>

      <button
        onClick={onClose}
        className={`${BUTTON_PRIMARY} mt-5 w-full justify-center`}
      >
        {t('projects:ecommerce.modal.close')}
      </button>
    </motion.div>
  )
}
