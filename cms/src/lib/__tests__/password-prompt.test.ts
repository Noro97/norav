import { PassThrough, Writable } from 'node:stream'
import { describe, expect, it, vi } from 'vitest'
import {
  askHidden,
  askNewPassword,
  checkNewPassword,
  checkPasswordFlag,
  MIN_PASSWORD_LENGTH,
  PasswordInputError,
} from '../password-prompt'

const PASSWORD = 'correct horse battery staple'

/**
 * A keyboard and a screen. Each time a question appears, the next answer is
 * typed, so a second prompt on the same input gets its own keystrokes.
 */
function fakeTerminal(answers: readonly string[], terminal = true) {
  const input = Object.assign(new PassThrough(), { isTTY: terminal, setRawMode: vi.fn() })
  const remaining = answers[Symbol.iterator]()
  const shown: string[] = []
  const output = new Writable({
    write(chunk, _encoding, done) {
      const text = String(chunk)
      shown.push(text)
      if (text.endsWith(': ')) {
        setImmediate(() => {
          const answer = remaining.next()
          if (!answer.done) input.write(answer.value)
        })
      }
      done()
    },
  })
  return { streams: { input, output, terminal }, input, screen: () => shown.join('') }
}

describe('askHidden', () => {
  it('returns what was typed and shows only the question', async () => {
    const { streams, screen } = fakeTerminal([`${PASSWORD}\r`])

    const answer = await askHidden('Password: ', streams)

    expect(answer).toBe(PASSWORD)
    expect(screen()).toBe('Password: \n')
  })

  it('takes a line feed as Enter too', async () => {
    const { streams } = fakeTerminal([`${PASSWORD}\n`])

    expect(await askHidden('Password: ', streams)).toBe(PASSWORD)
  })

  it('applies backspace', async () => {
    const { streams } = fakeTerminal(['abcdx\x7f\r'])

    expect(await askHidden('Password: ', streams)).toBe('abcd')
  })

  it('stops at the first Enter in pasted text', async () => {
    const { streams } = fakeTerminal([`${PASSWORD}\rsomething else\r`])

    expect(await askHidden('Password: ', streams)).toBe(PASSWORD)
  })

  it('turns terminal echo off while asking, and back on after', async () => {
    const { streams, input } = fakeTerminal([`${PASSWORD}\r`])

    await askHidden('Password: ', streams)

    expect(input.setRawMode.mock.calls).toEqual([[true], [false]])
  })

  it('gives up on Ctrl-C and puts the terminal back', async () => {
    const { streams, input, screen } = fakeTerminal(['abc\x03'])

    await expect(askHidden('Password: ', streams)).rejects.toThrow(PasswordInputError)
    expect(input.setRawMode.mock.calls.at(-1)).toEqual([false])
    expect(screen()).toBe('Password: \n')
  })

  it('gives up on Ctrl-D with nothing typed', async () => {
    const { streams } = fakeTerminal(['\x04'])

    await expect(askHidden('Password: ', streams)).rejects.toThrow(PasswordInputError)
  })

  it('reads the first line of piped input', async () => {
    const { streams, input } = fakeTerminal([], false)
    const answer = askHidden('Password: ', streams)

    input.end(`${PASSWORD}\r\nsecond line\n`)

    expect(await answer).toBe(PASSWORD)
    expect(input.setRawMode).not.toHaveBeenCalled()
  })

  it('reads piped input that has no newline at the end', async () => {
    const { streams, input } = fakeTerminal([], false)
    const answer = askHidden('Password: ', streams)

    input.end(PASSWORD)

    expect(await answer).toBe(PASSWORD)
  })

  it('gives up on empty piped input', async () => {
    const { streams, input } = fakeTerminal([], false)
    const answer = askHidden('Password: ', streams)

    input.end()

    await expect(answer).rejects.toThrow(PasswordInputError)
  })
})

describe('askNewPassword', () => {
  it('asks twice on a terminal and returns the password when both match', async () => {
    const { streams, screen } = fakeTerminal([`${PASSWORD}\r`, `${PASSWORD}\r`])

    const password = await askNewPassword('Password for you@example.com: ', streams)

    expect(password).toBe(PASSWORD)
    expect(screen()).toBe('Password for you@example.com: \nSame password again: \n')
  })

  it('refuses when the two entries differ, without repeating either', async () => {
    const { streams } = fakeTerminal([`${PASSWORD}\r`, `${PASSWORD}!\r`])

    const failure = askNewPassword('Password: ', streams)

    await expect(failure).rejects.toThrow(PasswordInputError)
    await expect(failure).rejects.not.toThrow(PASSWORD)
  })

  it('refuses a short password before asking again', async () => {
    const { streams, screen } = fakeTerminal(['too short\r', 'too short\r'])

    await expect(askNewPassword('Password: ', streams)).rejects.toThrow(PasswordInputError)
    expect(screen()).toBe('Password: \n')
  })

  it('refuses a Tab before asking again, since the sign-in form cannot take one', async () => {
    const { streams, screen } = fakeTerminal([`${PASSWORD}\t\r`, `${PASSWORD}\t\r`])

    await expect(askNewPassword('Password: ', streams)).rejects.toThrow(PasswordInputError)
    expect(screen()).toBe('Password: \n')
  })

  it('asks once when the input is piped', async () => {
    const { streams, input, screen } = fakeTerminal([], false)
    const password = askNewPassword('Password: ', streams)

    input.end(`${PASSWORD}\n`)

    expect(await password).toBe(PASSWORD)
    expect(screen()).toBe('Password: \n')
  })
})

describe('checkNewPassword', () => {
  it(`accepts ${MIN_PASSWORD_LENGTH} characters and refuses one fewer`, () => {
    expect(() => checkNewPassword('x'.repeat(MIN_PASSWORD_LENGTH))).not.toThrow()
    expect(() => checkNewPassword('x'.repeat(MIN_PASSWORD_LENGTH - 1))).toThrow(
      PasswordInputError,
    )
  })

  it('refuses control characters such as Tab and Escape', () => {
    expect(() => checkNewPassword(`${PASSWORD}\t`)).toThrow(PasswordInputError)
    expect(() => checkNewPassword(`${PASSWORD}\x1b[D`)).toThrow(PasswordInputError)
  })

  it('accepts spaces and letters beyond ASCII', () => {
    expect(() => checkNewPassword('пароль для входа')).not.toThrow()
  })
})

describe('checkPasswordFlag', () => {
  it('refuses --password for the live account, however long', () => {
    // npm prints the command line back, so the flag would put it on screen.
    expect(() => checkPasswordFlag(PASSWORD, true)).toThrow(PasswordInputError)
  })

  it('accepts --password for the embedded database', () => {
    expect(() => checkPasswordFlag(PASSWORD, false)).not.toThrow()
  })

  it('still checks the password for the embedded database', () => {
    expect(() => checkPasswordFlag('short', false)).toThrow(PasswordInputError)
  })
})
