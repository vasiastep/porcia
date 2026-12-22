import { createOwner, ownerExists } from '@/server/auth/owner'
import { disconnectDb } from '@/server/db/connect'
import { emailSchema } from '@/validation/login'
import { runScript, ScriptError, selectDatabase } from './lib/environment'
import { askNewPassword } from './lib/new-password'
import { createPrompt } from './lib/prompt'

const EXISTS = 'Власник уже існує. Щоб змінити пароль, виконайте npm run owner:password.'

const prompt = createPrompt()
await runScript(
  prompt,
  async () => {
    await selectDatabase(prompt)
    if (await ownerExists()) throw new ScriptError(EXISTS)
    const email = emailSchema.safeParse(await prompt.ask('Електронна пошта: '))
    if (!email.success) throw new ScriptError('Неправильний формат електронної пошти.')
    const password = await askNewPassword(prompt)
    if ((await createOwner(email.data, password)) === 'exists') throw new ScriptError(EXISTS)
    console.log('Власника створено. Тепер можна увійти.')
  },
  disconnectDb,
)
