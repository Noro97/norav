import { canDrawHeavy } from '@/motion/canRunHeavy'
import { Enhance } from '@/motion/Enhance'

const loadRays = () => import('@/gl/god-rays/motion')

/**
 * Paper's God Rays behind the first screen (owner, 2026-12-19). The box is empty until the page has
 * loaded, over the page's own ground, so neither the words nor the portrait wait for it.
 */
export default function HeroRays() {
  return (
    <Enhance load={loadRays} when={canDrawHeavy} className="hero-rays">
      {null}
    </Enhance>
  )
}
