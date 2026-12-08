import type { Locale } from '@norav/content-schema'
import type { DiagramLabels } from '../kit/types'

/*
 * The API contract's words, in each language the site speaks. The counts, and
 * what each run shows, are the published `/work/nova-prism` copy's own: "one
 * OpenAPI file describes all 70 REST operations, and one typed file describes
 * all 25 Socket.IO events. The API registers its routes from the contract and
 * refuses one that isn't in it", "a test fails unless every operation is
 * registered and has been called successfully". The buttons are new, reviewed
 * with the caption (G3).
 */
export const API_CONTRACT_LABELS: Record<Locale, DiagramLabels> = {
  en: {
    nodes: {
      operations: '70 operations',
      events: '25 events',
      routes: 'Routes',
      sockets: 'Socket.IO',
      test: 'Test',
    },
    zones: { contract: 'Contract', api: 'API' },
    scenarios: { register: 'Register routes', outside: 'Add a route outside the contract', test: 'Run the test' },
    outcomes: {
      register: 'The API registers its routes from the contract.',
      outside: "The API refuses a route that isn't in the contract.",
      test: 'A test fails unless every operation is registered and has been called successfully.',
    },
  },
  ru: {
    nodes: {
      operations: '70 операций',
      events: '25 событий',
      routes: 'Маршруты',
      sockets: 'Socket.IO',
      test: 'Тест',
    },
    zones: { contract: 'Контракт', api: 'API' },
    scenarios: { register: 'Зарегистрировать маршруты', outside: 'Добавить маршрут вне контракта', test: 'Запустить тест' },
    outcomes: {
      register: 'API регистрирует маршруты по контракту.',
      outside: 'API отказывается регистрировать маршрут, которого нет в контракте.',
      test: 'Тест падает, если хоть одна операция не зарегистрирована или ни разу не была успешно вызвана.',
    },
  },
}
