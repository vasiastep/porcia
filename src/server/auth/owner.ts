import 'server-only'
import { connectDb } from '@/server/db/connect'
import { OWNER_ID, Session, User } from '@/server/db/models'
import { isDuplicateKey } from '@/server/errors'
import { normalizeEmail } from '@/validation/login'
import { hashOwnerPassword } from './password'

export async function ownerExists(): Promise<boolean> {
  await connectDb()
  return (await User.exists({ _id: OWNER_ID })) !== null
}

/** Never overwrites an existing owner. */
export async function createOwner(email: string, password: string): Promise<'created' | 'exists'> {
  if (await ownerExists()) return 'exists'
  const passwordHash = await hashOwnerPassword(password)
  try {
    await User.create({ _id: OWNER_ID, email: normalizeEmail(email), passwordHash })
    return 'created'
  } catch (error) {
    if (isDuplicateKey(error)) return 'exists'
    throw error
  }
}

/** Replaces the hash and signs out every device. */
export async function changeOwnerPassword(password: string): Promise<'changed' | 'missing'> {
  await connectDb()
  const passwordHash = await hashOwnerPassword(password)
  const result = await User.updateOne({ _id: OWNER_ID }, { $set: { passwordHash } }, { runValidators: true })
  if (result.matchedCount !== 1) return 'missing'
  await Session.deleteMany({ ownerId: OWNER_ID })
  return 'changed'
}
