import type { Locale } from '@norav/content-schema'
import type { DiagramLabels } from '../kit/types'

/*
 * The judging queue's words, in each language the site speaks. Each step, and
 * what Before and After show, is the published `/work/proof` copy's own: "the
 * request waited for Gemini, up to 90 seconds, and Supabase cut it off with
 * HTTP 546", "the phone inserts a pending row. A trigger puts a job on a pgmq
 * queue, a worker calls Gemini, and the verdict comes back over Realtime, with
 * polling if that drops". The panels' names, the buttons and what Drop Realtime
 * shows are new, reviewed with the caption (G3).
 */
export const JUDGING_QUEUE_LABELS: Record<Locale, DiagramLabels> = {
  en: {
    nodes: {
      'before-phone': 'Phone',
      'before-request': 'Request',
      'before-gemini': 'Gemini',
      phone: 'Phone',
      row: 'Pending row',
      trigger: 'Trigger',
      job: 'pgmq job',
      worker: 'Worker',
      gemini: 'Gemini',
      verdict: 'Verdict',
      realtime: 'Realtime',
      'phone-again': 'Phone',
    },
    zones: { before: 'Before', after: 'After' },
    scenarios: { before: 'Before', after: 'After', 'drop-realtime': 'Drop Realtime' },
    outcomes: {
      before: 'The request waited for Gemini, up to 90 seconds, and Supabase cut it off with HTTP 546.',
      after:
        'The phone inserts a pending row. A trigger puts a job on a pgmq queue, a worker calls Gemini, and the verdict comes back over Realtime.',
      'drop-realtime': 'Realtime drops, and polling brings the verdict back instead.',
    },
  },
  ru: {
    nodes: {
      'before-phone': 'Телефон',
      'before-request': 'Запрос',
      'before-gemini': 'Gemini',
      phone: 'Телефон',
      row: 'Строка ожидания',
      trigger: 'Триггер',
      job: 'Задача pgmq',
      worker: 'Воркер',
      gemini: 'Gemini',
      verdict: 'Вердикт',
      realtime: 'Realtime',
      'phone-again': 'Телефон',
    },
    zones: { before: 'До', after: 'После' },
    scenarios: { before: 'До', after: 'После', 'drop-realtime': 'Отключить Realtime' },
    outcomes: {
      before: 'Запрос ждал Gemini до 90 секунд, и Supabase обрывал его с HTTP 546.',
      after:
        'Телефон вставляет строку в статусе ожидания. Триггер ставит задачу в очередь pgmq, воркер вызывает Gemini, а вердикт возвращается через Realtime.',
      'drop-realtime': 'Realtime обрывается, и вердикт возвращает опрос.',
    },
  },
}
