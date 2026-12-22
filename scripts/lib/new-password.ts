import { PASSWORD_MAX, PASSWORD_MIN } from '@/server/auth/password'
import { ScriptError } from './environment'
import type { Prompt } from './prompt'

export async function askNewPassword(prompt: Prompt): Promise<string> {
  const password = await prompt.ask(`Новий пароль, ${PASSWORD_MIN}–${PASSWORD_MAX} символів: `, { hidden: true })
  const length = [...password].length
  if (length < PASSWORD_MIN || length > PASSWORD_MAX) {
    throw new ScriptError(`Пароль має містити від ${PASSWORD_MIN} до ${PASSWORD_MAX} символів.`)
  }
  const repeated = await prompt.ask('Повторіть пароль: ', { hidden: true })
  if (repeated !== password) throw new ScriptError('Паролі не збігаються.')
  return password
}
