import 'server-only'
import * as argon2 from 'argon2'

export const PASSWORD_MIN = 15
export const PASSWORD_MAX = 128

export function hashOwnerPassword(password: string) {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19 * 1024,
    timeCost: 2,
    parallelism: 1,
  })
}

export function verifyOwnerPassword(hash: string, password: string) {
  return argon2.verify(hash, password)
}
