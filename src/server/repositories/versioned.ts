import 'server-only'
import mongoose, { type ClientSession, type Model, type QueryFilter, type UpdateQuery } from 'mongoose'
import type { RecordBase } from '@/server/db/schemas/nutrition'

/** `null` means a single write outside of a transaction. */
export type Tx = ClientSession | null

/**
 * One session for all queries. The driver commits, rolls back and repeats the function when it is safe.
 * `connection.transaction()` is not used: before a repeat it resets `__v`, which strict schemas without it reject.
 * The function therefore has to read everything again and must not reuse documents of an earlier attempt.
 */
export function inTransaction<T>(run: (tx: ClientSession) => Promise<T>): Promise<T> {
  return mongoose.connection.withSession((session) => session.withTransaction(() => run(session)))
}

/** Writes only when the stored version is the expected one, and moves it by 1. */
export async function updateVersioned<T extends RecordBase>(
  model: Model<T>,
  id: string,
  version: number,
  update: { $set: Partial<T>; $unset?: Record<string, 1> },
  tx: Tx,
  condition: QueryFilter<T> = {},
): Promise<boolean> {
  const filter = { ...condition, _id: id, version } as QueryFilter<T>
  const change = { ...update, $inc: { version: 1 } } as UpdateQuery<T>
  const result = await model.updateOne(filter, change, { runValidators: true, session: tx ?? undefined })
  return result.matchedCount === 1
}
