export { migratedPglite as migratedDatabase } from './pglite-db'
/** The admin's own origin: the same-origin gate lets these through. */
export const ORIGIN = 'https://cms.test'

/** A request as the admin sends one: JSON, from its own origin. */
export function adminRequest(path: string, method = 'GET', body?: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(method === 'GET' ? {} : { Origin: ORIGIN }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

/** A route's answer. The body stays loose: each test reads its own route's shape. */
export async function read(response: Response) {
  return { status: response.status, body: await response.json() }
}

/** A route's dynamic segment, as Next hands it over. */
export const params = <T>(value: T) => ({ params: Promise.resolve(value) })
