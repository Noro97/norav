import { describe, it, expect, beforeAll } from 'vitest'
import { executeCommand } from '../terminal-commands'
import type { Snapshot } from '@norav/content-schema'
import { bakedSnapshots } from '@/content'
import en from '@/content/snapshot.en.json'
import { setCurrentSnapshots } from '@/content/current'
import { profileOf } from '../profile'

const BAKED_SNAPSHOTS = bakedSnapshots({ en: en as unknown as Snapshot })
const PROFILE = profileOf(BAKED_SNAPSHOTS.en.settings)

beforeAll(async () => {
  await import('@/i18n')
  // TerminalSlot fetches these as the terminal opens.
  await (await import('@/i18n/lazy-namespaces')).loadNamespaces(['terminal'])
  // main.tsx does this before the first render.
  setCurrentSnapshots(BAKED_SNAPSHOTS)
})

describe('executeCommand', () => {
  it("prints the publish pipeline in the page's language", async () => {
    const i18n = (await import('@/i18n')).default
    const printed = () => executeCommand('pipeline').map((l) => l.content).join('\n')
    expect(printed()).toContain('Idle checksum ↔ CMS')
    await i18n.changeLanguage('ru')
    try {
      expect(printed()).toContain('Контрольная сумма')
    } finally {
      await i18n.changeLanguage('en')
    }
  })

  it('returns empty array for empty input', () => {
    expect(executeCommand('')).toEqual([])
    expect(executeCommand('   ')).toEqual([])
  })

  it('returns help output for help command', () => {
    const result = executeCommand('help')
    expect(result.length).toBeGreaterThan(5)
    expect(result[0]).toEqual({ type: 'input', content: 'help' })
    // Should contain output lines
    const outputs = result.filter((l) => l.type === 'output')
    expect(outputs.length).toBeGreaterThan(5)
  })

  it('returns file listing for ls', () => {
    const result = executeCommand('ls')
    expect(result[0]).toEqual({ type: 'input', content: 'ls' })
    const contents = result.map((l) => l.content)
    expect(contents.some((c) => c.includes('stack.txt'))).toBe(true)
  })

  it('lists no project whose page is gone', () => {
    for (const command of ['ls', 'ls -la']) {
      expect(executeCommand(command).map((l) => l.content).join('\n')).not.toMatch(/proof|nexusroute|merchforge|filtergraph|omnigrid/i)
    }
  })

  it('returns stack info for cat stack.txt', () => {
    const result = executeCommand('cat stack.txt')
    const contents = result.map((l) => l.content).join('\n')
    expect(contents).toContain('TypeScript')
    expect(contents).toContain('React')
    expect(contents).toContain('AI')
  })

  it('returns about info for cat about.txt', () => {
    const result = executeCommand('cat about.txt')
    const contents = result.map((l) => l.content).join('\n')
    expect(contents).toContain('Norayr Avetisyan')
    expect(contents).toContain('Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows')
  })

  it('prints exactly what it did when these facts were interface strings', () => {
    const lines = executeCommand('cat about.txt').map((l) => l.content)
    expect(lines.slice(1, 4)).toEqual([
      '',
      '  Norayr Avetisyan',
      '  Fullstack Engineer: Node.js, React, Next.js, TypeScript, AI workflows',
    ])
    expect(lines).toContain('  8+ years in JavaScript and TypeScript.')
    expect(lines.slice(-3)).toEqual([
      '  Currently open to fullstack roles at',
      '  remote EU/US product companies.',
      '',
    ])

    const hire = executeCommand('sudo hire').map((l) => l.content).join('\n')
    for (const row of [
      '✉  noroavetisyan@gmail.com',
      '◆  github.com/Noro97',
      '●  linkedin.com/in/norayravetisyan',
      '✈  t.me/antarber',
    ]) {
      expect(hire).toContain(row)
    }
  })

  it('reads the facts from the published snapshot', () => {
    const published = {
      ...BAKED_SNAPSHOTS.en,
      settings: {
        ...BAKED_SNAPSHOTS.en.settings,
        profile: {
          ...PROFILE,
          name: 'Someone Else',
          email: 'someone@example.com',
          availability: 'Not looking right now',
          links: { ...PROFILE.links, telegram: '' },
        },
      },
    }
    setCurrentSnapshots({ en: published, ru: published })
    try {
      const about = executeCommand('cat about.txt').map((l) => l.content)
      expect(about).toContain('  Someone Else')
      expect(about).toContain('  Currently not looking right now.')

      const hire = executeCommand('sudo hire').map((l) => l.content).join('\n')
      expect(hire).toContain('someone@example.com')
      expect(hire).not.toContain('t.me')
    } finally {
      setCurrentSnapshots(BAKED_SNAPSHOTS)
    }
  })

  it('prints every role and highlight in the profile for cat experience.txt', () => {
    const lines = executeCommand('cat experience.txt').map((l) => l.content)
    const flat = lines.join(' ').replace(/\s+/g, ' ')
    for (const { role, company, dates, highlights } of PROFILE.roles) {
      expect(lines).toContain(`  ${dates}`)
      expect(flat).toContain(`${role} @ ${company}`)
      for (const { text } of highlights) expect(flat).toContain(`- ${text}`)
    }
  })

  it('keeps cat experience.txt narrow, because terminal lines do not wrap', () => {
    for (const { content } of executeCommand('cat experience.txt')) {
      expect(content.length).toBeLessThanOrEqual(50)
    }
  })

  it('reads the roles from the published snapshot', () => {
    const published = {
      ...BAKED_SNAPSHOTS.en,
      settings: {
        ...BAKED_SNAPSHOTS.en.settings,
        profile: {
          ...PROFILE,
          roles: [
            {
              role: 'Tester',
              company: 'Acme',
              dates: '2030',
              type: '6-month contract, part-time, remote, ten hours a week',
              highlights: [{ text: 'Found it' }],
            },
          ],
        },
      },
    }
    setCurrentSnapshots({ en: published, ru: published })
    try {
      const lines = executeCommand('cat experience.txt').map((l) => l.content)
      const first = lines.indexOf('  2030')
      expect(lines.slice(first, first + 5)).toEqual([
        '  2030',
        '  Tester @ Acme',
        '  6-month contract, part-time, remote, ten hours a',
        '  week',
        '    - Found it',
      ])
      expect(lines.join('\n')).not.toContain('Vizogen')
    } finally {
      setCurrentSnapshots(BAKED_SNAPSHOTS)
    }
  })

  it('handles missing file for cat', () => {
    const result = executeCommand('cat nonexistent.txt')
    const contents = result.map((l) => l.content).join('\n')
    expect(contents).toContain('No such file')
  })

  it('handles cat without arguments', () => {
    const result = executeCommand('cat')
    expect(result.length).toBeGreaterThan(1)
  })

  it('returns date for date command', () => {
    const result = executeCommand('date')
    expect(result.length).toBeGreaterThan(1)
  })

  it('echoes text back', () => {
    const result = executeCommand('echo hello world')
    expect(result.some((l) => l.content === 'hello world')).toBe(true)
  })

  it('returns visitor info for whoami', () => {
    const result = executeCommand('whoami')
    const contents = result.map((l) => l.content).join('\n')
    expect(contents).toContain('visitor')
  })

  it('returns system info for neofetch', () => {
    const result = executeCommand('neofetch')
    const contents = result.map((l) => l.content).join('\n')
    expect(contents).toContain('React')
    expect(contents).toContain('TypeScript')
  })

  it('prints words, never the name of a string that is gone', () => {
    // i18next answers a missing key with the key itself.
    for (const command of ['help', 'ls', 'ls -la', 'cat', 'cat stack.txt', 'cat about.txt', 'cat experience.txt', 'cat nothing', 'whoami', 'neofetch', 'sudo hire', 'nonsense']) {
      for (const { content } of executeCommand(command).slice(1)) expect(content, command).not.toMatch(/(^|\s)(help|ls|cat|neofetch|whoami|sudo)\.[a-z]/)
    }
  })

  it('returns CLEAR signal for clear', () => {
    const result = executeCommand('clear')
    expect(result).toEqual([{ type: 'input', content: 'CLEAR' }])
  })

  it('returns contact info for sudo hire', () => {
    const result = executeCommand('sudo hire')
    const contents = result.map((l) => l.content).join('\n')
    expect(contents).toContain('noroavetisyan@gmail.com')
  })

  it('returns not found for unknown commands', () => {
    const result = executeCommand('foobar')
    const contents = result.map((l) => l.content).join('\n')
    expect(contents.toLowerCase()).toContain('not found')
  })

  it.each(['constructor', '__proto__'])('knows no command called %s, a name every object has', (name) => {
    const contents = executeCommand(`${name} x`).map((l) => l.content).join('\n')
    expect(contents.toLowerCase()).toContain('not found')
  })

  // `ask` is switched off while the account behind it has no credit. These two
  // describe that state; when ASK_ENABLED goes back to true they are what has
  // to change with it, which is the point of testing the behaviour rather than
  // the constant.
  it('says ask is switched off rather than reaching the network', () => {
    const result = executeCommand('ask What skills does he have?')
    const contents = result.map((l) => l.content).join('\n')
    expect(contents).toContain('switched off')
    // The marker is what makes useTerminal call the endpoint. Its absence is
    // the difference between a command that is off and one that is broken.
    expect(result.some((l) => l.content.startsWith('__ASK__'))).toBe(false)
  })

  it('leaves ask out of help while it is off', () => {
    const contents = executeCommand('help')
      .map((l) => l.content)
      .join('\n')
    expect(contents).not.toContain('ask ')
  })

  it('is case-insensitive for commands', () => {
    const result = executeCommand('HELP')
    const outputs = result.filter((l) => l.type === 'output')
    expect(outputs.length).toBeGreaterThan(0)
  })
})
