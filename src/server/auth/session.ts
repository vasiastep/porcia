import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { connectDb } from '@/server/db/connect'
import { OWNER_ID, Session } from '@/server/db/models'

export const SESSION_SECONDS = 30 * 24 * 60 * 60
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/

const digest = (token: string) => createHash('sha256').update(token).digest('hex')

export async function createSession(now = new Date()): Promise<string> {
  await connectDb()
  const token = randomBytes(32).toString('base64url')
  await Session.create({
    _id: digest(token),
    ownerId: OWNER_ID,
    createdAt: now,
    expiresAt: new Date(now.getTime() + SESSION_SECONDS * 1000),
  })
  return token
}

/** TTL removal can be late, so the expiry date is checked on every request. */
export async function isSessionValid(token: string | undefined, now = new Date()): Promise<boolean> {
  if (!token || !TOKEN_PATTERN.test(token)) return false
  await connectDb()
  const found = await Session.exists({ _id: digest(token), ownerId: OWNER_ID, expiresAt: { $gt: now } })
  return found !== null
}

export async function revokeSession(token: string | undefined): Promise<void> {
  if (!token || !TOKEN_PATTERN.test(token)) return
  await connectDb()
  await Session.deleteOne({ _id: digest(token) })
}
