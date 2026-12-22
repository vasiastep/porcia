import { createSession } from '@/server/auth/session'

/** The incoming request that the mocked `next/headers` reads. */
export const request = {
  headers: new Headers(),
  cookies: new Map<string, string>(),
  cookieOptions: new Map<string, Record<string, unknown>>(),
  reset() {
    this.headers = new Headers({ host: 'localhost:3000', 'x-forwarded-proto': 'http' })
    this.cookies.clear()
    this.cookieOptions.clear()
  },
}

export async function signIn(): Promise<string> {
  const token = await createSession()
  request.cookies.set('porciia-dev', token)
  return token
}
