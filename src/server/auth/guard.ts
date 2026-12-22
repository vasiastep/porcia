import 'server-only'
import { redirect } from 'next/navigation'
import { AppError } from '@/server/errors'
import { readSessionToken } from './request'
import { isSessionValid } from './session'

export async function hasOwnerSession(): Promise<boolean> {
  return isSessionValid(await readSessionToken())
}

/** Every private read function and Server Action calls this next to the data access. */
export async function requireOwner(): Promise<void> {
  if (!(await hasOwnerSession())) throw new AppError('UNAUTHENTICATED', 'Увійдіть, щоб продовжити.')
}

/** Runs the reads of a page and sends a visitor without a session to the login page. */
export async function forPage<T>(read: () => Promise<T>): Promise<T> {
  try {
    return await read()
  } catch (error) {
    if (error instanceof AppError && error.code === 'UNAUTHENTICATED') redirect('/login')
    throw error
  }
}
