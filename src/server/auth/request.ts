import 'server-only'
import { cookies, headers } from 'next/headers'
import { SESSION_SECONDS } from './session'

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

/**
 * The name follows the protocol of the request, because a production build is also checked on localhost.
 * Plain HTTP on any other host gets the secure cookie, which the browser then refuses to keep.
 */
async function sessionCookie() {
  const list = await headers()
  const protocol = list.get('x-forwarded-proto')?.split(',')[0]?.trim()
  const hostname = (list.get('host') ?? '').replace(/:\d+$/, '')
  const local = protocol !== 'https' && LOCAL_HOSTS.has(hostname)
  return {
    name: local ? 'porciia-dev' : '__Host-porciia',
    options: { httpOnly: true, secure: !local, sameSite: 'lax', path: '/' } as const,
  }
}

export async function readSessionToken(): Promise<string | undefined> {
  const { name } = await sessionCookie()
  return (await cookies()).get(name)?.value
}

export async function writeSessionToken(token: string): Promise<void> {
  const { name, options } = await sessionCookie()
  ;(await cookies()).set(name, token, { ...options, maxAge: SESSION_SECONDS })
}

export async function clearSessionToken(): Promise<void> {
  const { name, options } = await sessionCookie()
  ;(await cookies()).set(name, '', { ...options, maxAge: 0 })
}

/** Only Vercel sets `x-forwarded-for` itself. Anywhere else the client could forge it. */
export async function loginSource(): Promise<string> {
  if (process.env.VERCEL !== '1') return 'local'
  const address = (await headers()).get('x-forwarded-for')?.split(',')[0]?.trim()
  return address || 'unknown'
}
