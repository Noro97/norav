export const config = { runtime: 'edge' }

/**
 * A build file that isn't there: one an older page asks for after a deploy replaced it. vercel.json
 * sends /assets/ here only when no file answers, because its header rule, which keeps a build file
 * for a year, can't tell a 404 from a file. What a function says of caching wins over that rule.
 */
export default function handler(): Response {
  return new Response('Not found', {
    status: 404,
    headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
  })
}
