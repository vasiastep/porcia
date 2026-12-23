import 'server-only'
import { randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import { connectDb } from './connect'
import { Dish, Goal, LoginAttempt, Meal, Product, Recipe, Session, User } from './models'

const MODELS = [Product, Recipe, Dish, Meal, Goal, User, Session, LoginAttempt]

export class ReplicaSetRequiredError extends Error {
  override name = 'ReplicaSetRequiredError'

  constructor() {
    super(
      'Сервер MongoDB не працює як replica set, тому транзакції недоступні. ' +
        'Додайте до налаштувань сервера розділ replication із replSetName: rs0, перезапустіть його ' +
        'і один раз виконайте rs.initiate() з адресою 127.0.0.1:27017.',
    )
  }
}

/** Creates collections and indexes and proves that transactions work. Saved records stay as they are. */
export async function setupDatabase(): Promise<void> {
  await connectDb()
  const db = mongoose.connection.db
  if (!db) throw new Error('No database connection')

  const hello = await db.command({ hello: 1 })
  if (!hello.setName) throw new ReplicaSetRequiredError()

  const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map(({ name }) => name))
  for (const model of MODELS) {
    if (!existing.has(model.collection.name)) await model.createCollection()
    await model.createIndexes()
  }
  await checkTransaction()
}

async function checkTransaction() {
  const collection = mongoose.connection.collection(`setupCheck_${randomUUID()}`)
  await mongoose.connection.createCollection(collection.collectionName)
  try {
    await mongoose.connection.transaction(async (session) => {
      await collection.insertOne({ ok: true }, { session })
      await collection.updateOne({ ok: true }, { $set: { ok: false } }, { session })
    })
    if ((await collection.countDocuments({ ok: false })) !== 1) throw new Error('Transaction check failed')
  } finally {
    await collection.drop()
  }
}
