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

export function checkPasswordLength(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new PasswordInputError(
      `Use at least ${MIN_PASSWORD_LENGTH} characters — this account can edit the live site.`,
    )
  }
}

/**
 * Asks twice on a keyboard, because a typo nobody saw would set a password
 * nobody knows. Piped input is read once: it has no second line to give.
 */
export async function askNewPassword(question: string, streams: PromptStreams): Promise<string> {
  const password = await askHidden(question, streams)
  checkPasswordLength(password)
  if (!streams.terminal) return password

  const again = await askHidden('Same password again: ', streams)
  if (again !== password) throw new PasswordInputError('The two entries differ. Nothing changed.')
  return password
}
