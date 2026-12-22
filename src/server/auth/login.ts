import 'server-only'
import { randomUUID } from 'node:crypto'
import { connectDb } from '@/server/db/connect'
import { LoginAttempt, OWNER_ID, User } from '@/server/db/models'
import { loginSchema } from '@/validation/login'
import { verifyOwnerPassword } from './password'
import { createSession } from './session'

const MAX_FAILURES = 5
const WINDOW_MS = 5 * 60 * 1000

export type LoginResult = { ok: true; token: string } | { ok: false; reason: 'invalid' | 'limited' }

export async function attemptLogin(input: unknown, source: string, now = new Date()): Promise<LoginResult> {
  const parsed = loginSchema.safeParse(input)
  if (!parsed.success) return { ok: false, reason: 'invalid' }

  await connectDb()
  // The attempt is stored before it is counted, so parallel requests cannot slip past the limit.
  const attemptId = randomUUID()
  await LoginAttempt.create({
    _id: attemptId,
    source,
    createdAt: now,
    expiresAt: new Date(now.getTime() + WINDOW_MS),
  })
  if ((await LoginAttempt.countDocuments({ source, expiresAt: { $gt: now } })) > MAX_FAILURES) {
    await LoginAttempt.deleteOne({ _id: attemptId })
    return { ok: false, reason: 'limited' }
  }

  const owner = await User.findById(OWNER_ID).select('+passwordHash').lean()
  const passwordMatches = owner !== null && (await verifyOwnerPassword(owner.passwordHash, parsed.data.password))
  if (!passwordMatches || owner.email !== parsed.data.email) return { ok: false, reason: 'invalid' }

  await LoginAttempt.deleteMany({ source })
  return { ok: true, token: await createSession(now) }
}
