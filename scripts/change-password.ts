import { changeOwnerPassword, ownerExists } from '@/server/auth/owner'
import { disconnectDb } from '@/server/db/connect'
import { runScript, ScriptError, selectDatabase } from './lib/environment'
import { askNewPassword } from './lib/new-password'
import { createPrompt } from './lib/prompt'

const MISSING = 'Власника ще немає. Виконайте npm run owner:create.'

const prompt = createPrompt()
await runScript(
  prompt,
  async () => {
    await selectDatabase(prompt)
    if (!(await ownerExists())) throw new ScriptError(MISSING)
    if ((await changeOwnerPassword(await askNewPassword(prompt))) === 'missing') throw new ScriptError(MISSING)
    console.log('Пароль змінено. Усі пристрої потребують нового входу.')
  },
  disconnectDb,
)
