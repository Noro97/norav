import { canDrawHeavy } from '@/motion/canRunHeavy'
import { Enhance } from '@/motion/Enhance'

const loadSquircles = () => import('@/gl/squircles/motion')

/**
 * A grid of glowing rounded squares behind the first screen (owner, 2026-12-19). The box is empty until
 * the page has loaded, over the page's own ground, so neither the words nor the portrait wait for it.
 */
export default function HeroSquircles() {
  return (
    <Enhance load={loadSquircles} when={canDrawHeavy} className="hero-squircles">
      {null}
    </Enhance>
  )
}
