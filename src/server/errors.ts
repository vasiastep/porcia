import 'server-only'
import type { Failure } from '@/domain/contract'
import type { ErrorCode } from '@/domain/types'

type Details = Pick<Failure, 'fields' | 'affectedMeals' | 'sources'>

/** An expected failure. `message` is Ukrainian text that the owner may see. */
export class AppError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details: Details = {},
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000
}

/** Driver messages can contain the database address, so only the class and code are logged. */
export function logUnexpected(where: string, error: unknown): void {
  const name = error instanceof Error ? error.name : typeof error
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '-'
  console.error(`[porciia] ${where}: ${name} (${code})`)
}
