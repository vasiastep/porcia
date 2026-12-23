import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import mongoose from 'mongoose'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createOwner } from '@/server/auth/owner'
import { LoginAttempt, Session } from '@/server/db/models'
import { saveGoal } from '@/server/actions/goal'
import { createRecipe } from '@/server/actions/recipes'
import { addressWithoutDatabase } from '../../scripts/lib/backup'
import { dropTestDatabase, TEST_URI, testDatabaseName } from '../support/database'
import { GOAL } from '../support/samples'
import { addMeal, addPuree, dishPortion, ok } from './helpers'
import { signIn } from './request'

let folder: string
beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'porciia-test-'))
})
afterEach(() => {
  rmSync(folder, { recursive: true, force: true })
})

/** The real script in an empty folder, so the backups of the owner stay untouched. */
function runBackup(env: Record<string, string> = {}, args: string[] = []) {
  const options = ['--tsconfig', resolve('tsconfig.json'), '--conditions=react-server', resolve('scripts/backup-db.ts'), ...args]
  const result = spawnSync(resolve('node_modules/.bin/tsx'), options, {
    cwd: folder, encoding: 'utf8', env: { ...process.env, ...env } as NodeJS.ProcessEnv,
  })
  return { status: result.status, output: result.stdout + result.stderr }
}

describe('backup', () => {
  it('I28 a restored copy has the same records, without sessions, login attempts or the address', async () => {
    await signIn()
    await createOwner('owner@example.test', 'a long test password')
    const puree = await addPuree(350)
    await addMeal([dishPortion(puree, 175)], { finish: [{ dishId: puree.id, expectedVersion: 1 }] })
    ok(await createRecipe({ id: crypto.randomUUID(), name: 'Пюре', items: [{ productId: puree.carrot.id, grams: 100 }] }))
    ok(await saveGoal({ perDay: GOAL }))
    await LoginAttempt.collection.insertOne({ _id: 'key' as never, count: 1, expiresAt: new Date(Date.now() + 60_000) })
    expect(await Session.countDocuments()).toBe(1)

    const { status, output } = runBackup()
    expect(output).toMatch(/^Копію збережено: backups\/porciia_test_\w+-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.archive\.gz\./)
    expect(status).toBe(0)
    expect(output).not.toContain('127.0.0.1')
    const files = readdirSync(join(folder, 'backups'))
    expect(files).toHaveLength(1)
    const archive = join(folder, 'backups', files[0]!)
    expect(statSync(archive).mode & 0o777).toBe(0o600)

    const source = mongoose.connection
    const copy = source.useDb(testDatabaseName())
    try {
      const restore = spawnSync('mongorestore', [
        `--uri=${TEST_URI}`, '--gzip', `--archive=${archive}`, `--nsFrom=${source.name}.*`, `--nsTo=${copy.name}.*`,
      ])
      expect(restore.status).toBe(0)
      const read = (name: string, db = source) => db.collection(name).find().sort({ _id: 1 }).toArray()
      for (const name of ['products', 'recipes', 'dishes', 'meals', 'goals', 'users']) {
        const records = await read(name)
        expect(records.length).toBeGreaterThan(0)
        expect(await read(name, copy)).toEqual(records)
      }
      for (const name of ['sessions', 'loginAttempts']) expect(await read(name, copy)).toEqual([])
    } finally {
      await dropTestDatabase(copy)
    }
  })

  it('a wrong database name or address gives an explanation and leaves no file', async () => {
    const empty = runBackup()
    expect(empty).toMatchObject({ status: 1, output: expect.stringContaining('немає власника') })
    const secret = runBackup({ MONGODB_URI: 'mongodb://someone:hidden-word@127.0.0.1:1/?serverSelectionTimeoutMS=300' })
    expect(secret.status).toBe(1)
    expect(secret.output).not.toMatch(/hidden-word|someone|127\.0\.0\.1/)
    expect(runBackup({}, ['--all'])).toMatchObject({ status: 1, output: expect.stringContaining('--all') })
    expect(readdirSync(folder)).toEqual([])
  })

  it('the database in the address does not argue with the chosen one', () => {
    expect(addressWithoutDatabase(TEST_URI)).toBe(TEST_URI)
    expect(addressWithoutDatabase('mongodb://h1:1,h2:2/other')).toBe('mongodb://h1:1,h2:2/')
    expect(addressWithoutDatabase('mongodb://u:p@h/other?w=1')).toBe('mongodb://u:p@h/?w=1&authSource=other')
    expect(addressWithoutDatabase('mongodb://u:p@h/other?authSource=admin')).toBe('mongodb://u:p@h/?authSource=admin')
    expect(addressWithoutDatabase('mongodb+srv://u:p@h/porciia?w=majority')).toBe('mongodb+srv://u:p@h/?w=majority')
    expect(() => addressWithoutDatabase('not an address')).toThrow('MONGODB_URI')
  })
})
