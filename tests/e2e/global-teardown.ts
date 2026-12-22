import { dropTestDatabase } from '../support/database'
import { openDatabase } from './support'

export default async function globalTeardown() {
  const connection = await openDatabase()
  await dropTestDatabase(connection)
  await connection.close()
}
