import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { test as base, expect, type BrowserContext, type Page } from '@playwright/test'
import mongoose, { type Connection } from 'mongoose'
import { clearTestDatabase, TEST_URI } from '../support/database'

export const EMAIL = 'owner@example.test'
const ZONE = 'Europe/Kyiv'

export const openDatabase = () =>
  mongoose.createConnection(TEST_URI, { dbName: process.env.E2E_DB, autoIndex: false, autoCreate: false }).asPromise()

/** The calendar day of the emulated phone. */
export function day(offset = 0): string {
  const [date] = new Intl.DateTimeFormat('sv-SE', { timeZone: ZONE, dateStyle: 'short' }).format(new Date()).split(' ')
  const [year, month, dayOfMonth] = date!.split('-').map(Number)
  const shifted = new Date(Date.UTC(year!, month! - 1, dayOfMonth! + offset))
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'UTC', dateStyle: 'short' }).format(shifted)
}

/** Opens a session without the login form. */
export async function addSession(context: BrowserContext, db: Connection) {
  const token = randomBytes(32).toString('base64url')
  const now = new Date()
  await db.collection('sessions').insertOne({
    _id: createHash('sha256').update(token).digest('hex') as never,
    ownerId: 'owner',
    createdAt: now,
    expiresAt: new Date(now.getTime() + 3_600_000),
  })
  await context.addCookies([{ name: 'porciia-dev', value: token, url: 'http://localhost:3100', httpOnly: true, sameSite: 'Lax' }])
}

export async function logIn(page: Page) {
  await page.goto('/')
  await expect(page).toHaveURL(/\/login$/)
  await page.getByLabel('Електронна пошта').fill(EMAIL)
  await page.getByLabel('Пароль', { exact: true }).fill(process.env.E2E_PASSWORD!)
  await page.getByRole('button', { name: 'Увійти' }).click()
  await expect(page).toHaveURL(/\/diary/)
}

/** `owner` is a page with a valid session. Every test starts with an empty diary. */
export const test = base.extend<{ owner: Page; reset: void }, { db: Connection }>({
  db: [
    async ({}, provide) => {
      const connection = await openDatabase()
      await provide(connection)
      await connection.close()
    },
    { scope: 'worker' },
  ],
  reset: [
    async ({ db }, provide) => {
      await clearTestDatabase(db, ['users'])
      await provide()
    },
    { auto: true },
  ],
  owner: async ({ page, context, db }, provide) => {
    await addSession(context, db)
    await provide(page)
  },
})

export { expect }

type Values = { kcal: number; proteinG: number; fatG: number; carbsG: number }
const stamps = (createdAt = new Date()) => ({ version: 1, createdAt, updatedAt: createdAt })

/** Records that a scenario needs before it starts. What the scenario is about is entered in the browser. */
export function seed(db: Connection) {
  return {
    async product(name: string, per100: Values) {
      const _id = randomUUID()
      await db.collection('products').insertOne({ _id: _id as never, name, per100, ...stamps() })
      return { productId: _id, productVersion: 1, name, per100 }
    },
    async dish(
      name: string,
      preparedOn: string,
      cookedWeightG: number,
      ingredients: Array<{ productId: string; productVersion: number; name: string; per100: Values; grams: number }>,
    ) {
      const _id = randomUUID()
      const lines = ingredients.map((line) => ({ lineId: randomUUID(), ...line }))
      await db.collection('dishes').insertOne({
        _id: _id as never, name, preparedOn, cookedWeightG, status: 'available', ingredients: lines, ...stamps(),
      })
      return _id
    },
    async meal(eatenOn: string, eatenAt: string, mealType: string, portions: Array<Record<string, unknown>>) {
      const _id = randomUUID()
      const lines = portions.map((line) => ({ lineId: randomUUID(), ...line }))
      await db.collection('meals').insertOne({ _id: _id as never, eatenOn, eatenAt, mealType, portions: lines, ...stamps() })
      return _id
    },
    async goal(perDay: Values) {
      await db.collection('goals').insertOne({ _id: 'daily' as never, perDay, ...stamps() })
    },
  }
}
