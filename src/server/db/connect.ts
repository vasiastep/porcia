import 'server-only'
import mongoose from 'mongoose'
import { databaseEnv } from '@/server/env'

// Kept on globalThis so that hot reloading reuses the connection of the process.
const holder = globalThis as typeof globalThis & { porciiaConnection?: Promise<unknown> | null }

/** Parallel first calls wait for one attempt. A failed attempt does not block the next one. */
export async function connectDb(): Promise<void> {
  if (mongoose.connection.readyState === mongoose.ConnectionStates.connected) return
  holder.porciiaConnection ??= open().catch((error: unknown) => {
    holder.porciiaConnection = null
    throw error
  })
  await holder.porciiaConnection
}

async function open() {
  const { uri, dbName } = databaseEnv()
  await mongoose.connect(uri, {
    dbName,
    autoIndex: false,
    autoCreate: false,
    maxPoolSize: 5,
    serverSelectionTimeoutMS: 5000,
  })
}

export async function disconnectDb(): Promise<void> {
  holder.porciiaConnection = null
  await mongoose.disconnect()
}
