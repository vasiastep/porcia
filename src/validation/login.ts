import { z } from 'zod'

export const normalizeEmail = (email: string) => email.trim().toLowerCase()

export const emailSchema = z.string().max(254).transform(normalizeEmail).pipe(z.email())

export const loginSchema = z.object({
  email: emailSchema,
  // The password is compared as it was typed. The limit only bounds the work of the hash function.
  password: z.string().min(1).max(1024),
})
