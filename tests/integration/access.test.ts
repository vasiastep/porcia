import mongoose from 'mongoose'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { login, logout } from '@/server/actions/auth'
import { hasOwnerSession } from '@/server/auth/guard'
import { attemptLogin } from '@/server/auth/login'
import { changeOwnerPassword, createOwner } from '@/server/auth/owner'
import * as password from '@/server/auth/password'
import { createSession, isSessionValid, revokeSession } from '@/server/auth/session'
import { LoginAttempt, Session, User } from '@/server/db/models'
import { setupDatabase } from '@/server/db/setup'
import { clearTestDatabase, dropTestDatabase } from '../support/database'
import { request, signIn } from './request'

const EMAIL = 'owner@example.test'
const PASSWORD = 'correct horse battery'
const minutes = (count: number) => count * 60_000

function form(email: string, secret: string) {
  const data = new FormData()
  data.set('email', email)
  data.set('password', secret)
  return data
}
const submit = (email: string, secret: string) => login({ error: null, email: '' }, form(email, secret))

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('owner', () => {
  it('I01 creating the owner twice keeps one record with the first hash', async () => {
    expect(await createOwner(`  ${EMAIL.toUpperCase()} `, PASSWORD)).toBe('created')
    const before = await User.collection.findOne({})
    expect(await createOwner('other@example.test', 'another long password')).toBe('exists')
    expect(await User.collection.find({}).toArray()).toEqual([before])
    expect(before).toMatchObject({ _id: 'owner', email: EMAIL })
    expect(before?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/)
    expect(JSON.stringify(before)).not.toContain(PASSWORD)
  })

  it('I15 a plain query has no password hash, the login check reads it on the server', async () => {
    await createOwner(EMAIL, PASSWORD)
    const plain = await User.findById('owner').lean()
    expect(plain).toMatchObject({ email: EMAIL })
    expect(plain).not.toHaveProperty('passwordHash')
    expect((await attemptLogin({ email: EMAIL, password: PASSWORD }, 'local')).ok).toBe(true)
  })

  it('a new password signs out every device', async () => {
    await createOwner(EMAIL, PASSWORD)
    const token = await createSession()
    expect(await changeOwnerPassword('a completely new one')).toBe('changed')
    expect(await isSessionValid(token)).toBe(false)
    expect((await attemptLogin({ email: EMAIL, password: PASSWORD }, 'local')).ok).toBe(false)
    expect((await attemptLogin({ email: EMAIL, password: 'a completely new one' }, 'local')).ok).toBe(true)
  })
})

describe('session', () => {
  it('I02 wrong address and wrong password look the same, expired and revoked sessions are rejected', async () => {
    await createOwner(EMAIL, PASSWORD)
    const wrongEmail = await submit('nobody@example.test', PASSWORD)
    const wrongPassword = await submit(EMAIL, 'not the password at all')
    expect(wrongEmail.error).toBe('Неправильна адреса або пароль')
    expect(wrongPassword.error).toBe(wrongEmail.error)
    expect(JSON.stringify(wrongPassword)).not.toContain('not the password')
    expect(await Session.countDocuments()).toBe(0)

    // The record is still in the collection, only its date has passed.
    const old = await createSession(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000 - 1000))
    expect(await Session.countDocuments()).toBe(1)
    request.cookies.set('porciia-dev', old)
    expect(await hasOwnerSession()).toBe(false)

    const revoked = await signIn()
    expect(await hasOwnerSession()).toBe(true)
    await revokeSession(revoked)
    expect(await hasOwnerSession()).toBe(false)
  })

  it('login stores only the digest of the token and logout removes this session', async () => {
    await createOwner(EMAIL, PASSWORD)
    await expect(submit(EMAIL, PASSWORD)).rejects.toThrow('REDIRECT /diary')
    const token = request.cookies.get('porciia-dev')!
    expect(request.cookieOptions.get('porciia-dev')).toMatchObject({
      httpOnly: true, secure: false, sameSite: 'lax', path: '/', maxAge: 2_592_000,
    })
    expect(JSON.stringify(await Session.find().lean())).not.toContain(token)

    const other = await createSession()
    await expect(logout()).rejects.toThrow('REDIRECT /login')
    expect(await isSessionValid(token)).toBe(false)
    expect(await isSessionValid(other)).toBe(true)
    expect(request.cookies.size).toBe(0)
  })

  it('the secure cookie is used everywhere but plain HTTP on localhost', async () => {
    await createOwner(EMAIL, PASSWORD)
    for (const [host, protocol] of [['porciia.example', 'https'], ['192.168.1.5:3000', 'http']] as const) {
      request.reset()
      request.headers = new Headers({ host, 'x-forwarded-proto': protocol })
      await expect(submit(EMAIL, PASSWORD)).rejects.toThrow('REDIRECT /diary')
      expect([...request.cookies.keys()]).toEqual(['__Host-porciia'])
      expect(request.cookieOptions.get('__Host-porciia')).toMatchObject({ secure: true, httpOnly: true, path: '/' })
      expect(request.cookieOptions.get('__Host-porciia')).not.toHaveProperty('domain')
    }
  })
})

describe('login limit', () => {
  it('I25 the sixth attempt is rejected without checking the password', async () => {
    await createOwner(EMAIL, PASSWORD)
    const start = new Date()
    const wrong = { email: EMAIL, password: 'wrong password here' }
    for (let index = 0; index < 5; index += 1) {
      expect(await attemptLogin(wrong, 'a', start)).toEqual({ ok: false, reason: 'invalid' })
    }
    const verify = vi.spyOn(password, 'verifyOwnerPassword')
    const right = { email: EMAIL, password: PASSWORD }
    expect(await attemptLogin(right, 'a', start)).toEqual({ ok: false, reason: 'limited' })
    expect(verify).not.toHaveBeenCalled()
    expect(await LoginAttempt.countDocuments({ source: 'a' })).toBe(5)

    expect((await attemptLogin(right, 'b', start)).ok).toBe(true)
    const later = new Date(start.getTime() + minutes(5) + 1)
    expect(await LoginAttempt.countDocuments({ source: 'a' })).toBe(5)
    expect((await attemptLogin(right, 'a', later)).ok).toBe(true)
    expect(await LoginAttempt.countDocuments({ source: 'a' })).toBe(0)
  })

  it('I25 six parallel failures cannot get around the limit', async () => {
    await createOwner(EMAIL, PASSWORD)
    const verify = vi.spyOn(password, 'verifyOwnerPassword')
    const wrong = { email: EMAIL, password: 'wrong password here' }
    const results = await Promise.all(Array.from({ length: 6 }, () => attemptLogin(wrong, 'a')))
    expect(results.every(({ ok }) => !ok)).toBe(true)
    expect(verify.mock.calls.length).toBeLessThanOrEqual(5)
    expect(results.filter((result) => !result.ok && result.reason === 'limited').length).toBeGreaterThanOrEqual(1)
  })

  it('x-forwarded-for counts only on Vercel', async () => {
    await createOwner(EMAIL, PASSWORD)
    request.headers.set('x-forwarded-for', '203.0.113.7')
    await submit(EMAIL, 'wrong password here')
    vi.stubEnv('VERCEL', '1')
    await submit(EMAIL, 'wrong password here')
    const sources = (await LoginAttempt.find().sort({ createdAt: 1 }).lean()).map(({ source }) => source)
    expect(sources).toEqual(['local', '203.0.113.7'])
  })
})

describe('database', () => {
  it('the setup creates the documented indexes and can run again', async () => {
    await setupDatabase()
    const db = mongoose.connection.db!
    const names = (await db.listCollections().toArray()).map(({ name }) => name).sort()
    expect(names).toEqual(['dishes', 'goals', 'loginAttempts', 'meals', 'products', 'recipes', 'sessions', 'users'])
    const keys = async (name: string) => (await db.collection(name).indexes()).map(({ key }) => Object.keys(key).join())
    expect(await keys('meals')).toEqual(['_id', 'eatenOn,eatenAt,_id', 'portions.dishId', 'portions.productId'])
    expect(await keys('dishes')).toEqual(['_id', 'status,preparedOn,createdAt', 'preparedOn,createdAt'])
    expect(await keys('loginAttempts')).toEqual(['_id', 'source,expiresAt', 'expiresAt'])
    const [, products] = await db.collection('products').indexes()
    expect(products?.collation?.locale).toBe('uk')
    const [, sessions] = await db.collection('sessions').indexes()
    expect(sessions?.expireAfterSeconds).toBe(0)
  })

  it('I28 the test cleanup refuses any database without the prefix', async () => {
    const deleteMany = vi.fn()
    const drop = vi.fn()
    for (const name of ['porciia', 'porciia_tests', 'porciia_test_', 'admin']) {
      const connection = { name, db: { collections: async () => [{ deleteMany }] }, dropDatabase: drop }
      await expect(clearTestDatabase(connection as never)).rejects.toThrow('Refusing')
      await expect(dropTestDatabase(connection as never)).rejects.toThrow('Refusing')
    }
    expect(deleteMany).not.toHaveBeenCalled()
    expect(drop).not.toHaveBeenCalled()
  })
})
