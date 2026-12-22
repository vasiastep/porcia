import mongoose from 'mongoose'
import { afterAll, beforeAll, beforeEach, vi } from 'vitest'
import { disconnectDb } from '@/server/db/connect'
import { setupDatabase } from '@/server/db/setup'
import { clearTestDatabase, dropTestDatabase, TEST_URI, testDatabaseName } from '../support/database'
import { request } from './request'

process.env.MONGODB_URI = TEST_URI
process.env.MONGODB_DB = testDatabaseName()

vi.mock('next/headers', async () => {
  const { request } = await import('./request')
  return {
    headers: async () => request.headers,
    cookies: async () => ({
      get: (name: string) => (request.cookies.has(name) ? { name, value: request.cookies.get(name) } : undefined),
      set: (name: string, value: string, options: { maxAge?: number }) => {
        request.cookieOptions.set(name, options)
        if (options.maxAge === 0) request.cookies.delete(name)
        else request.cookies.set(name, value)
      },
    }),
  }
})
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`)
  },
}))

beforeAll(setupDatabase)
beforeEach(async () => {
  request.reset()
  await clearTestDatabase(mongoose.connection)
})
afterAll(async () => {
  await dropTestDatabase(mongoose.connection)
  await disconnectDb()
})
