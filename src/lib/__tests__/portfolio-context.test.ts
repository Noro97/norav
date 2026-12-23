import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import baked from '@/content/snapshot.en.json'
import { buildPortfolioContext } from '../portfolio-context'
import { bareUrl, profileOf, wrapWords } from '../profile'

const PROFILE = profileOf(baked.settings)

/** `ask` is paused; these describe the endpoint as it is when it isn't. */
const paused = vi.hoisted(() => ({ value: false }))
vi.mock('@/lib/ask', () => ({
  get ASK_ENABLED() {
    return !paused.value
  },
}))

describe('buildPortfolioContext', () => {
  const prompt = buildPortfolioContext(PROFILE)

  it('holds the identity from facts.md', () => {
    for (const fact of [
      'Name: Norayr Avetisyan',
      'Role: Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows',
      '8+ years in JavaScript and TypeScript, since August 2018',
      'Yerevan, Armenia (UTC+4). Remote, EU/US overlap',
      'noroavetisyan@gmail.com',
      'Armenian (native), Russian (fluent), English (professional)',
      'BSc Computer Science, Armenian State University of Economics',
    ]) {
      expect(prompt).toContain(fact)
    }
  })

  it('holds every role and the numbers approved for it, in order', () => {
    const order = PROFILE.roles.map(({ company, role }) => prompt.indexOf(`${role} @ ${company}`))
    expect(order.every((position) => position > 0)).toBe(true)
    expect(order).toEqual([...order].sort((a, b) => a - b))

    for (const { highlights } of PROFILE.roles) {
      for (const { text } of highlights) expect(prompt).toContain(text)
    }
    expect(prompt).toContain('Founder and only engineer, took it to a closed beta')
    expect(prompt).toContain('LCP 4.1s to 1.3s')
  })

  it('says what the Lab is, and names no demo the site has removed', () => {
    expect(prompt).toContain('They are not shipped client or employer work')
    expect(prompt).not.toMatch(/live demo|NexusRoute|OmniGrid|FilterGraph|MerchForge/i)
  })

  it('answers from whatever the profile says, not a copy of its own', () => {
    const edited = buildPortfolioContext({ ...PROFILE, name: 'Someone Else', availability: 'Not looking' })
    expect(edited).toContain('Name: Someone Else')
    expect(edited).toContain('Status: Not looking')
    expect(edited).not.toContain('Norayr')
  })
})

describe('the helpers the terminal prints with', () => {
  it('writes a link the way a person would', () => {
    expect(bareUrl('https://www.linkedin.com/in/norayravetisyan/')).toBe('linkedin.com/in/norayravetisyan')
    expect(bareUrl('https://t.me/antarber')).toBe('t.me/antarber')
  })

  it('breaks lines between words', () => {
    expect(wrapWords('Currently open to senior fullstack roles at remote EU/US product companies.', 40)).toEqual([
      'Currently open to senior fullstack roles',
      'at remote EU/US product companies.',
    ])
    expect(wrapWords('', 40)).toEqual([])
  })
})

describe('the prompt /api/chat sends', () => {
  const published = { settings: { profile: { ...PROFILE, availability: 'Published just now' } } }

  /** Answers the CMS with `cms`, and records what Anthropic was sent. */
  function stubNetwork(cms: () => Promise<Response>) {
    const sent: { system: string }[] = []
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).includes('/api/public/content')) return cms()
      sent.push(JSON.parse(String(init?.body)))
      return new Response(new ReadableStream({ start: (controller) => controller.close() }))
    })
    vi.stubGlobal('fetch', fetchMock)
    return { sent, fetchMock }
  }

  async function ask() {
    vi.resetModules()
    const { handleChat } = await import('../../../server/chat')
    const request = (
      body: unknown = { messages: [{ role: 'user', content: 'hello' }] },
      headers: Record<string, string> = {},
    ) =>
      new Request('http://localhost/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers },
        body: typeof body === 'string' ? body : JSON.stringify(body),
      })
    return { handleChat, request }
  }

  beforeEach(() => {
    vi.stubEnv('ANTHROPIC_API_KEY', 'test-key')
    vi.stubEnv('CMS_URL', 'https://cms.example/')
  })

  afterEach(() => {
    paused.value = false
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('comes from what the CMS publishes now', async () => {
    const { sent, fetchMock } = stubNetwork(async () => Response.json(published))
    const { handleChat, request } = await ask()

    await handleChat(request(), '1.1.1.1')

    expect(sent[0]!.system).toContain('Status: Published just now')
    expect(fetchMock.mock.calls[0]![0]).toBe('https://cms.example/api/public/content?locale=en')
  })

  it('asks the CMS once, then reuses the answer', async () => {
    const { sent, fetchMock } = stubNetwork(async () => Response.json(published))
    const { handleChat, request } = await ask()

    await handleChat(request(), '2.2.2.2')
    await handleChat(request(), '2.2.2.2')

    expect(sent).toHaveLength(2)
    expect(fetchMock.mock.calls.filter(([url]) => String(url).includes('/api/public/content'))).toHaveLength(1)
  })

  it.each([
    ['is down', async () => Promise.reject(new Error('refused'))],
    ['answers with an error', async () => new Response('nope', { status: 500 })],
    ['has published no profile yet', async () => Response.json({ settings: {} })],
  ])('still answers when the CMS %s', async (_name, cms) => {
    const { sent } = stubNetwork(cms)
    const { handleChat, request } = await ask()

    const response = await handleChat(request(), '3.3.3.3')

    expect(response.status).toBe(200)
    expect(sent[0]!.system).toContain('Name: Norayr Avetisyan')
  })

  it('does not call the CMS for a request it refuses', async () => {
    const { fetchMock } = stubNetwork(async () => Response.json(published))
    const { handleChat, request } = await ask()

    const response = await handleChat(request({ messages: [] }), '4.4.4.4')

    expect(response.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it.each([
    ['null', null],
    ['a message that is null', { messages: [null] }],
    ['a message whose text is an object', { messages: [{ role: 'user', content: { text: 'hi' } }] }],
    ['a message with no text', { messages: [{ role: 'user' }] }],
    ['no JSON at all', 'hello'],
  ])('refuses %s rather than failing on it', async (_name, body) => {
    const { fetchMock } = stubNetwork(async () => Response.json(published))
    const { handleChat, request } = await ask()

    expect((await handleChat(request(body), '5.5.5.5')).status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('answers the site’s own pages, and no other site’s', async () => {
    const { sent } = stubNetwork(async () => Response.json(published))
    const { handleChat, request } = await ask()
    const from = async (origin: string) =>
      (await handleChat(request(undefined, { Origin: origin, Host: 'norav.dev' }), '6.6.6.6')).status

    expect(await from('https://elsewhere.example')).toBe(403)
    expect(await from('null')).toBe(403)
    expect(sent).toHaveLength(0)
    expect(await from('https://norav.dev')).toBe(200)
  })

  it('refuses a body a page elsewhere could post without asking', async () => {
    const { fetchMock } = stubNetwork(async () => Response.json(published))
    const { handleChat, request } = await ask()

    expect((await handleChat(request(undefined, { 'Content-Type': 'text/plain' }), '7.7.7.7')).status).toBe(415)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('spends nothing while ask is paused', async () => {
    paused.value = true
    const { fetchMock } = stubNetwork(async () => Response.json(published))
    const { handleChat, request } = await ask()

    const response = await handleChat(request(), '8.8.8.8')

    expect(response.status).toBe(503)
    expect(await response.json()).toEqual({ error: 'unconfigured' })
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
