import { existsSync, readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import type { Prompt } from './prompt'

/** An expected failure with Ukrainian text for the terminal. */
export class ScriptError extends Error {}

const NAMES = ['MONGODB_URI', 'MONGODB_DB'] as const

/**
 * Chooses the database. Without `--atlas` it is the development one from `.env.local`, or from variables that are
 * already set. With `--atlas` only the file `.env.atlas.local` counts and the owner has to confirm.
 */
export async function selectDatabase(prompt: Prompt): Promise<void> {
  const args = process.argv.slice(2)
  const unknown = args.find((argument) => argument !== '--atlas')
  if (unknown) throw new ScriptError(`Невідомий параметр ${unknown}. Дозволено тільки --atlas.`)

  const atlas = args.includes('--atlas')
  const file = atlas ? '.env.atlas.local' : '.env.local'
  if (atlas || !NAMES.every((name) => process.env[name])) {
    const values = existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {}
    for (const name of NAMES) {
      const value = values[name] || (atlas ? undefined : process.env[name])
      if (!value) throw new ScriptError(`Не задано ${name}. Додайте змінну до файлу ${file}.`)
      process.env[name] = value
    }
  }
  if (atlas) {
    const answer = await prompt.ask('Вибрано РОБОЧУ базу в Atlas. Щоб продовжити, введіть «так»: ')
    if (answer.trim().toLowerCase() !== 'так') throw new ScriptError('Скасовано. Нічого не змінено.')
  }
}

/** Driver messages can contain the database address, so it never reaches the terminal. */
export async function runScript(prompt: Prompt, main: () => Promise<void>, cleanUp: () => Promise<void>): Promise<void> {
  try {
    await main()
  } catch (error) {
    process.exitCode = 1
    if (error instanceof ScriptError) console.error(error.message)
    else if (error instanceof Error && error.name === 'ReplicaSetRequiredError') console.error(error.message)
    else console.error(`Не вдалося виконати команду (${error instanceof Error ? error.name : 'невідома помилка'}). Перевірте адресу бази та з’єднання.`)
  } finally {
    prompt.close()
    await cleanUp()
  }
}
