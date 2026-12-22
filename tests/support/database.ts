import { randomBytes } from 'node:crypto'
import type { Connection } from 'mongoose'

export const TEST_URI = 'mongodb://127.0.0.1:27017/?replicaSet=rs0'
const PREFIX = 'porciia_test_'

export const testDatabaseName = () => PREFIX + randomBytes(6).toString('hex')

/** The local server also holds other projects, so tests refuse to clear any database but their own. */
export function assertTestDatabase(name: string | undefined): void {
  if (!name || !name.startsWith(PREFIX) || name === PREFIX) {
    throw new Error(`Refusing to clear "${name}": the name must start with ${PREFIX}`)
  }
}

/** Removes the documents and keeps the indexes. */
export async function clearTestDatabase(connection: Connection, except: string[] = []): Promise<void> {
  assertTestDatabase(connection.name)
  for (const collection of await connection.db!.collections()) {
    if (!except.includes(collection.collectionName)) await collection.deleteMany({})
  }
}

export async function dropTestDatabase(connection: Connection): Promise<void> {
  assertTestDatabase(connection.name)
  await connection.dropDatabase()
}
