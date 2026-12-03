import { createInterface } from 'node:readline'
import { Writable } from 'node:stream'

/**
 * The password prompt for `npm run user:add`. Nothing typed is shown, so
 * nothing typed can be read back from a terminal's scrollback.
 */

export const MIN_PASSWORD_LENGTH = 12

/** Refusals meant for the person at the prompt. None repeats what they typed. */
export class PasswordInputError extends Error {}

export interface PromptStreams {
  input: NodeJS.ReadableStream
  output: NodeJS.WritableStream
  /** True for a keyboard. Raw mode is what stops the terminal itself echoing keys. */
  terminal: boolean
}

const CANCELLED = 'Cancelled. Nothing changed.'

// readline redraws the line as it's edited. Sending that nowhere hides it.
function discard(): Writable {
  return new Writable({ write: (_chunk, _encoding, done) => done() })
}

export function askHidden(question: string, streams: PromptStreams): Promise<string> {
  const { input, output, terminal } = streams
  output.write(question)
  const rl = createInterface({ input, output: discard(), terminal, historySize: 0 })

  return new Promise((resolve, reject) => {
    const cancel = () => settle(() => reject(new PasswordInputError(CANCELLED)))
    const settle = (done: () => void) => {
      rl.off('close', cancel)
      rl.close()
      output.write('\n')
      done()
    }
    rl.once('line', (line) => settle(() => resolve(line)))
    rl.once('SIGINT', cancel)
    rl.once('close', cancel)
    rl.once('error', (error) => settle(() => reject(error)))
  })
}

// Tab, Escape and arrow keys end up in the line as these. The sign-in form
// can't take them, so a password holding one couldn't be used to sign in.
function hasControlCharacter(text: string): boolean {
  return [...text].some((char) => char < ' ' || char === '\u007f')
}

export function checkNewPassword(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new PasswordInputError(
      `Use at least ${MIN_PASSWORD_LENGTH} characters — this account can edit the live site.`,
    )
  }
  if (hasControlCharacter(password)) {
    throw new PasswordInputError(
      "Tab, Escape and other control keys can't be typed at the sign-in form. Nothing changed.",
    )
  }
}

/** npm prints the command line back, so the flag puts the password on screen. */
export function checkPasswordFlag(password: string, toProduction: boolean): void {
  if (toProduction) {
    throw new PasswordInputError(
      'Leave out --password for the live account: npm prints it back. You will be asked instead.',
    )
  }
  checkNewPassword(password)
}

/**
 * Asks twice on a keyboard, because a typo nobody saw would set a password
 * nobody knows. Piped input is read once: it has no second line to give.
 */
export async function askNewPassword(question: string, streams: PromptStreams): Promise<string> {
  const password = await askHidden(question, streams)
  checkNewPassword(password)
  if (!streams.terminal) return password

  const again = await askHidden('Same password again: ', streams)
  if (again !== password) throw new PasswordInputError('The two entries differ. Nothing changed.')
  return password
}
