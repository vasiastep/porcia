import 'server-only'
import { Schema } from 'mongoose'
import { defineModel } from './define'

export const OWNER_ID = 'owner'

export type UserDoc = {
  _id: typeof OWNER_ID
  email: string
  passwordHash: string
  createdAt: Date
  updatedAt: Date
}
/** `_id` is the SHA-256 digest of the token, the token itself is only in the cookie. */
export type SessionDoc = { _id: string; ownerId: typeof OWNER_ID; createdAt: Date; expiresAt: Date }
export type LoginAttemptDoc = { _id: string; source: string; createdAt: Date; expiresAt: Date }

const userSchema = new Schema<UserDoc>(
  {
    _id: { type: String, required: true, enum: [OWNER_ID] },
    email: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
  },
  { timestamps: true, versionKey: false, strict: 'throw', collection: 'users' },
)

const sessionSchema = new Schema<SessionDoc>(
  {
    _id: { type: String, required: true },
    ownerId: { type: String, required: true, enum: [OWNER_ID] },
    createdAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false, strict: 'throw', collection: 'sessions' },
)
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

const loginAttemptSchema = new Schema<LoginAttemptDoc>(
  {
    _id: { type: String, required: true },
    source: { type: String, required: true },
    createdAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  { versionKey: false, strict: 'throw', collection: 'loginAttempts' },
)
loginAttemptSchema.index({ source: 1, expiresAt: 1 })
loginAttemptSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })

export const User = defineModel('User', userSchema)
export const Session = defineModel('Session', sessionSchema)
export const LoginAttempt = defineModel('LoginAttempt', loginAttemptSchema)
