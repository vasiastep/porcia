import 'server-only'
import { revalidatePath } from 'next/cache'
import type { z } from 'zod'
import type { Failure } from '@/domain/contract'
import { requireOwner } from '@/server/auth/guard'
import { AppError, logUnexpected } from '@/server/errors'
import { fieldErrors } from '@/validation/records'

type Section = '/diary' | '/stats' | '/dishes' | '/products'

/**
 * The common path of every private action: session, input, change, refresh of the pages.
 * An unexpected error may have happened after the write, so the form is told that the result is unknown.
 */
export async function runAction<S extends z.ZodType, R extends { ok: true }>(
  schema: S,
  input: unknown,
  change: (input: z.output<S>) => Promise<R>,
  refresh: Section[],
): Promise<R | Failure> {
  try {
    await requireOwner()
    const parsed = schema.safeParse(input)
    if (!parsed.success) {
      const fields = fieldErrors(parsed.error)
      return { ok: false, code: 'INVALID_INPUT', message: 'Перевірте виділені поля.', fields }
    }
    const result = await change(parsed.data)
    for (const path of refresh) revalidatePath(path)
    return result
  } catch (error) {
    if (error instanceof AppError) return { ok: false, code: error.code, message: error.message, ...error.details }
    logUnexpected('action', error)
    return { ok: false, code: 'SAVE_UNCONFIRMED', message: 'Не вдалося підтвердити запис.' }
  }
}
