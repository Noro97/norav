import type { Locale } from '@norav/content-schema'
import type { DiagramLabels } from '../kit/types'

/*
 * The publish pipeline's words, in each language the site speaks. Each step is
 * the published `/work/norav` copy's own word for it: "publish validates every
 * block", "an immutable publication", "bakes the published snapshot", "every
 * route is prerendered", "the first paint makes no request to the CMS", "once
 * the page is idle, it asks the CMS for a checksum and swaps in newer content".
 * The buttons and what each run shows are new, reviewed with the caption (G3).
 */
export const PUBLISH_PIPELINE_LABELS: Record<Locale, DiagramLabels> = {
  en: {
    nodes: {
      edit: 'Edit',
      validate: 'Validate',
      publication: 'Publication vN',
      bake: 'Bake',
      prerender: 'Prerender',
      'first-paint': 'First paint',
      checksum: 'Idle checksum',
      swap: 'Swap',
    },
    zones: { cms: 'CMS', build: 'Build', page: 'Page' },
    scenarios: { publish: 'Publish', 'cms-down': 'CMS down', invalid: 'Invalid block' },
    outcomes: {
      publish:
        'Published, baked into the build and prerendered. Once the page is idle, it asks the CMS for a checksum and swaps in the newer content.',
      'cms-down': 'The CMS is down, and the page still paints: the first paint makes no request to the CMS.',
      invalid: "Validation refuses the block, so a page that would render broken can't be published.",
    },
  },
  ru: {
    nodes: {
      edit: 'Правка',
      validate: 'Проверка',
      publication: 'Публикация vN',
      bake: 'Запекание',
      prerender: 'Пререндер',
      'first-paint': 'Первая отрисовка',
      checksum: 'Контрольная сумма',
      swap: 'Подмена',
    },
    zones: { cms: 'CMS', build: 'Сборка', page: 'Страница' },
    scenarios: { publish: 'Опубликовать', 'cms-down': 'CMS упала', invalid: 'Неверный блок' },
    outcomes: {
      publish:
        'Опубликовано, запечено в сборку и пререндерено. Когда страница простаивает, она спрашивает у CMS контрольную сумму и подменяет контент на новый.',
      'cms-down': 'CMS упала, а страница всё равно отрисовывается: первая отрисовка не делает ни одного запроса к CMS.',
      invalid: 'Проверка отклоняет блок, поэтому страницу, которая отрисуется сломанной, опубликовать нельзя.',
    },
  },
}
