import 'server-only'

export function databaseEnv(): { uri: string; dbName: string } {
  const uri = process.env.MONGODB_URI
  const dbName = process.env.MONGODB_DB
  if (!uri || !dbName) throw new Error('MONGODB_URI and MONGODB_DB must be set')
  return { uri, dbName }
}
