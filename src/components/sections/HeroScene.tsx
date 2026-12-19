import { canDrawHeavy } from '@/motion/canRunHeavy'
import { Enhance } from '@/motion/Enhance'

const loadScene = () => import('@/gl/hero/motion')

/**
 * What stands behind the first screen's words: a grid of glowing rounded squares and the robot in front
 * of it (owner, 2026-12-19). The box is empty until the page has loaded, over the page's own ground and
 * the robot's still picture, so neither the words nor the picture wait for it.
 */
export default function HeroScene() {
  return (
    <Enhance load={loadScene} when={canDrawHeavy} className="hero-scene">
      {null}
    </Enhance>
  )
}
