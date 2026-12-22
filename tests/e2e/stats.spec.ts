import type { Page } from '@playwright/test'
import { APPLE, BREAD } from '../support/samples'
import { addNewMeal, pickSource, total } from './steps'
import { day, expect, seed, test } from './support'

const KEYS = ['kcal', 'proteinG', 'fatG', 'carbsG'] as const
const NAMES = { kcal: 'Калорії', proteinG: 'Білки', fatG: 'Жири', carbsG: 'Вуглеводи' }
type Records = Map<string, typeof APPLE>

const show = (key: (typeof KEYS)[number], value: number) =>
  new Intl.NumberFormat('uk-UA', { maximumFractionDigits: key === 'kcal' ? 0 : 1 }).format(value)

/** Counts the expected numbers from the records, apart from the code of the application. */
async function expectPeriod(page: Page, records: Records, from: string, to: string) {
  const inside = [...records].filter(([date]) => date >= from && date <= to)
  const past = inside.filter(([date]) => date !== day())
  for (const key of KEYS) {
    const sum = inside.reduce((result, [, value]) => result + value[key], 0)
    const average = past.reduce((result, [, value]) => result + value[key], 0) / past.length
    const cells = page.getByRole('row', { name: new RegExp(`^${NAMES[key]}`) }).getByRole('cell')
    await expect(cells).toHaveText([past.length ? show(key, average) : '—', show(key, sum)])
  }
  const length = (Date.parse(to) - Date.parse(from)) / 86_400_000 + 1
  await expect(page.getByText(new RegExp(`Записи є за ${inside.length} з ${length} д`))).toBeVisible()
  await expect(page.getByTestId('day-chart').locator('[data-day]')).toHaveCount(length)
}

test('E05 every period agrees with the records, and today changes only the sum', async ({ owner: page, db }) => {
  const apple = await seed(db).product('Яблуко', APPLE)
  const bread = await seed(db).product('Хліб', BREAD)
  const records: Records = new Map()
  for (const offset of [-40, -33, -29, -20, -11, -8, -6, -5, -3, -1, 0]) {
    const grams = 107 - offset * 3
    const portions = [{ kind: 'product', ...apple, grams }, { kind: 'product', ...bread, grams: 40 }]
    await seed(db).meal(day(offset), '00:00', 'snack', portions)
    const value = (key: (typeof KEYS)[number]) => (APPLE[key] * grams) / 100 + (BREAD[key] * 40) / 100
    records.set(day(offset), { kcal: value('kcal'), proteinG: value('proteinG'), fatG: value('fatG'), carbsG: value('carbsG') })
  }
  await page.goto('/diary')
  await page.getByRole('link', { name: 'Статистика' }).click()
  await expect(page.getByRole('link', { name: '7 днів' })).toHaveAttribute('aria-current', 'page')
  await expectPeriod(page, records, day(-6), day())
  await page.getByRole('link', { name: 'Місяць' }).click()
  await expect(page.getByRole('link', { name: 'Місяць' })).toHaveAttribute('aria-current', 'page')
  await expectPeriod(page, records, `${day().slice(0, 7)}-01`, day())
  await page.getByRole('link', { name: '30 днів' }).click()
  await expect(page.getByRole('link', { name: '30 днів' })).toHaveAttribute('aria-current', 'page')
  await expectPeriod(page, records, day(-29), day())
  await page.getByLabel('Від').fill(day(-40))
  await page.getByLabel('До').fill(day(-8))
  await page.getByRole('button', { name: 'Показати' }).click()
  await expect(page).toHaveURL(new RegExp(`from=${day(-40)}&to=${day(-8)}$`))
  await expectPeriod(page, records, day(-40), day(-8))

  await page.getByLabel('До').fill(day(-41))
  await page.getByRole('button', { name: 'Показати' }).click()
  await expect(page.getByText('Початок періоду пізніший за кінець')).toBeVisible()
  await page.goto(`/stats?from=${day(-1)}&to=${day(-2)}`)
  await expect(page.getByText('Початок періоду пізніший за кінець')).toBeVisible()
  await expect(page.getByLabel('Від')).toHaveValue(day(-1))

  await page.goto('/diary')
  await addNewMeal(page, 'Перекус')
  await pickSource(page, 'Яблуко')
  await page.getByLabel('Вага порції, г').fill('150')
  await page.getByRole('button', { name: 'Записати' }).click()
  await expect(total(page)).toBeVisible()
  await expect(page).toHaveURL(/\/diary\?/)
  const before = records.get(day())!
  const after = Object.fromEntries(KEYS.map((key) => [key, before[key] + APPLE[key] * 1.5])) as typeof APPLE
  await page.getByRole('link', { name: 'Статистика' }).click()
  // The average is computed from the same past days as before the snack.
  await expectPeriod(page, new Map(records).set(day(), after), day(-6), day())

  await page.getByRole('button', { name: 'Білки' }).click()
  await expect(page.getByRole('heading', { name: 'Білки за днями, г' })).toBeVisible()
  await page.getByTestId('day-chart').locator(`[data-day="${day(-3)}"]`).click()
  await expect(page).toHaveURL(new RegExp(`/diary\\?date=${day(-3)}`))
  await page.goBack()
  await page.getByRole('link', { name: /^вчора/ }).click()
  await expect(page).toHaveURL(new RegExp(`/diary\\?date=${day(-1)}`))
})

test('an empty period says so', async ({ owner: page }) => {
  await page.goto('/stats')
  await expect(page.getByText('За цей період немає записів')).toBeVisible()
})
