import { disconnectDb } from '@/server/db/connect'
import { setupDatabase } from '@/server/db/setup'
import { runScript, selectDatabase } from './lib/environment'
import { createPrompt } from './lib/prompt'

const prompt = createPrompt()
await runScript(
  prompt,
  async () => {
    await selectDatabase(prompt)
    await setupDatabase()
    console.log('Базу підготовлено: колекції та індекси є, транзакції працюють.')
  },
  disconnectDb,
)
