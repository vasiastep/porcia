import { relative, resolve } from 'node:path'
import mongoose from 'mongoose'
import { connectDb, disconnectDb } from '@/server/db/connect'
import { User } from '@/server/db/models'
import { databaseEnv } from '@/server/env'
import { backupDatabase } from './lib/backup'
import { runScript, ScriptError, selectDatabase } from './lib/environment'
import { createPrompt } from './lib/prompt'

const prompt = createPrompt()
await runScript(
  prompt,
  async () => {
    await selectDatabase(prompt)
    await connectDb()
    if ((await User.countDocuments()) === 0) {
      throw new ScriptError(`У базі ${mongoose.connection.name} немає власника. Перевірте MONGODB_DB. Копію не створено.`)
    }
    const { uri, dbName } = databaseEnv()
    const file = await backupDatabase(uri, dbName, resolve('backups'))
    console.log(`Копію збережено: ${relative('.', file)}. У ній є хеш пароля, тому не передавайте файл іншим.`)
  },
  disconnectDb,
)
