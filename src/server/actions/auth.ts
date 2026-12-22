'use server'

import { redirect } from 'next/navigation'
import { attemptLogin } from '@/server/auth/login'
import { clearSessionToken, loginSource, readSessionToken, writeSessionToken } from '@/server/auth/request'
import { revokeSession } from '@/server/auth/session'
import { logUnexpected } from '@/server/errors'

export type LoginState = { error: string | null; email: string }

const MESSAGES = {
  invalid: 'Неправильна адреса або пароль',
  limited: 'Забагато спроб. Спробуйте за кілька хвилин',
}

export async function login(_previous: LoginState, form: FormData): Promise<LoginState> {
  const email = form.get('email')
  const password = form.get('password')
  const typedEmail = typeof email === 'string' ? email.slice(0, 254) : ''
  try {
    const result = await attemptLogin({ email, password }, await loginSource())
    if (!result.ok) return { error: MESSAGES[result.reason], email: typedEmail }
    await writeSessionToken(result.token)
  } catch (error) {
    logUnexpected('login', error)
    return { error: 'Немає з’єднання з базою. Спробуйте ще раз', email: typedEmail }
  }
  redirect('/diary')
}

export async function logout(): Promise<void> {
  try {
    await revokeSession(await readSessionToken())
  } finally {
    await clearSessionToken()
  }
  redirect('/login')
}
