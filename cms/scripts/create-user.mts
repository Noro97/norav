/**
 * Creates (or re-passwords) an admin account. There is no public sign-up.
 *
 *   npm run user:add -- --email you@example.com
 *
 * It asks for the password twice and shows nothing as it's typed. Piped input
 * is read once. `--password '…'` works for the embedded database only: npm
 * prints it back, the shell keeps it, and `ps` shows it. That writes to the
 * embedded database; `npm run user:add:production` is the one that touches the
 * live account.
 */
import { assertExclusiveLocalDb, assertIntendedDatabase, closeDb, query, queryOne } from '../src/lib/db'
import { hashPassword } from '../src/lib/password'
import { askNewPassword, checkPasswordFlag, PasswordInputError } from '../src/lib/password-prompt'
import { dropPreviewTokens } from '../src/lib/preview'

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? undefined : process.argv[index + 1]
}

const toProduction = assertIntendedDatabase('user:add')
await assertExclusiveLocalDb()

const email = arg('email')
if (!email) {
  console.error('Usage: npm run user:add -- --email you@example.com [--password ...] [--role owner|editor]')
  process.exit(1)
}

async function readPassword(email: string): Promise<string> {
  const given = arg('password')
  if (!given) {
    return askNewPassword(`Password for ${email}: `, {
      input: process.stdin,
      output: process.stdout,
      terminal: process.stdin.isTTY === true,
    })
  }
  checkPasswordFlag(given, toProduction)
  return given
}

const password = await readPassword(email).catch((error: unknown) => {
  if (!(error instanceof PasswordInputError)) throw error
  console.error(error.message)
  process.exit(1)
})

const role = arg('role') ?? 'owner'
const hash = await hashPassword(password)

const existing = await queryOne<{ id: string }>(
  `select id from admin_users where lower(email) = lower($1)`,
  [email],
)

if (existing) {
  await query(`update admin_users set password_hash = $2, is_active = true where id = $1`, [
    existing.id,
    hash,
  ])
  // Any session opened with the old password stops working immediately, and any preview it made.
  await query(`update sessions set revoked_at = now() where user_id = $1 and revoked_at is null`, [
    existing.id,
  ])
  await dropPreviewTokens(existing.id)
  console.log(`Password updated for ${email}; existing sessions revoked.`)
} else {
  await query(`insert into admin_users (email, password_hash, role) values ($1, $2, $3)`, [
    email,
    hash,
    role,
  ])
  console.log(`Created ${role} ${email}.`)
}

await closeDb()
