import type { Locator, Page } from '@playwright/test'
import { APPLE, BREAD, PUMPKIN } from '../support/samples'
import { total } from './steps'
import { day, expect, seed, test } from './support'

const KEYBOARD = 336

/** The page itself must never scroll sideways. */
async function expectNoSideScroll(page: Page) {
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(extra, page.url()).toBeLessThanOrEqual(0)
}

for (const width of [320, 390, 430]) {
  test(`E06 the last line of a big dish is changed and saved on a ${width} px screen`, async ({ owner: page, db }) => {
    await page.setViewportSize({ width, height: 844 })
    const lines = []
    for (let index = 1; index <= 16; index += 1) {
      const product = await seed(db).product(`Інгредієнт з доволі довгою назвою ${index}`, PUMPKIN)
      lines.push({ ...product, grams: 100 })
    }
    const dish = await seed(db).dish('Велика страва', day(), 1500, lines)
    await page.goto(`/dishes/${dish}?edit=1`)
    const last = page.getByRole('listitem', { name: 'Інгредієнт з доволі довгою назвою 16' })
    const weight = last.getByLabel('Вага, г')
    await expect(weight).toHaveAttribute('inputmode', 'decimal')
    await expect(page.getByLabel('Вага готової страви, г')).toHaveAttribute('inputmode', 'decimal')
    await expectNoSideScroll(page)

    // The keyboard takes the lower part of the screen.
    await page.setViewportSize({ width, height: 844 - KEYBOARD })
    await weight.click()
    await weight.fill('250,5')
    const save = page.getByRole('button', { name: 'Зберегти', exact: true })
    await expect(save).toBeInViewport({ ratio: 1 })
    await expect(weight).toBeInViewport({ ratio: 1 })
    const [field, button] = [(await weight.boundingBox())!, (await save.boundingBox())!]
    expect(field.y + field.height).toBeLessThanOrEqual(button.y)
    await page.setViewportSize({ width, height: 844 })
    await save.click()
    await expect(page).toHaveURL(new RegExp(`/dishes/${dish}$`))
    await expect(page.getByText('250,5 г')).toBeVisible()
    const stored = await db.collection('dishes').findOne({ _id: dish as never })
    expect(stored!.ingredients[15].grams).toBe(250.5)
  })

  test(`E06 a field under the keyboard moves above the save button on a ${width} px screen`, async ({ owner: page, db }) => {
    await page.setViewportSize({ width, height: 844 })
    const bread = await seed(db).product('Хліб', BREAD)
    const apple = await seed(db).product('Яблуко', APPLE)
    const meal = await seed(db).meal(day(-1), '13:00', 'lunch', [{ kind: 'product', ...bread, grams: 40 }, { kind: 'product', ...apple, grams: 150 }])
    await page.goto(`/diary/${meal}`)
    const weight = page.getByRole('listitem', { name: 'Яблуко' }).getByLabel('Вага порції, г')
    const save = page.getByRole('button', { name: 'Записати' })
    await weight.click()
    // The keyboard opens after the tap and makes the page smaller.
    await page.setViewportSize({ width, height: 844 - KEYBOARD })
    await expect(save).toBeInViewport({ ratio: 1 })
    const bottom = async (locator: Locator) => {
      const box = (await locator.boundingBox())!
      return box.y + box.height
    }
    await expect.poll(async () => (await bottom(weight)) <= (await save.boundingBox())!.y).toBe(true)
    await expect(weight).toBeInViewport({ ratio: 1 })
    await weight.fill('200')
    await save.click()
    await expect(page).toHaveURL(new RegExp(`date=${day(-1)}`))
    await expect(page.getByText('200 г')).toBeVisible()
  })

  test(`E06 no page scrolls sideways on a ${width} px screen`, async ({ owner: page, db, browser }) => {
    await page.setViewportSize({ width, height: 700 })
    const long = 'Дуже довга назва страви з печерицями, вершками та пармезаном'
    const product = await seed(db).product(long, APPLE)
    const bread = await seed(db).product('Хліб', BREAD)
    const dish = await seed(db).dish(long, day(), 12345.5, [{ ...product, grams: 12000 }])
    const portions = [{ kind: 'product', ...product, grams: 9999.5 }, { kind: 'product', ...bread, grams: 40 }]
    const meal = await seed(db).meal(day(), '00:00', 'breakfast', portions)
    await seed(db).meal(day(-1), '13:00', 'lunch', portions)
    const pages = [
      `/diary?date=${day()}`, '/diary/new', `/diary/${meal}`, '/dishes', '/dishes/new', `/dishes/${dish}`, `/dishes/${dish}?edit=1`,
      '/products', '/products/new', `/products/${product.productId}`, '/dishes?tab=recipes', '/recipes/new', '/diary/goal',
    ]
    const visit = async (path: string) => {
      await page.goto(path)
      await expect(page.getByRole('heading').first()).toBeVisible()
      await expectNoSideScroll(page)
    }
    for (const path of pages) await visit(path)
    // Without a period the page shows only its title at first and then opens the last seven days.
    await page.goto('/stats')
    await expect(page.getByRole('link', { name: '7 днів' })).toHaveAttribute('aria-current', 'page')
    await expect(page.getByRole('table').first()).toBeVisible()
    await expectNoSideScroll(page)
    await seed(db).goal({ kcal: 12345, proteinG: 1234.5, fatG: 1234.5, carbsG: 1234.5 })
    await visit(`/diary?date=${day()}`)
    await expect(total(page).getByRole('listitem')).toHaveCount(4)
    const guest = await browser.newContext({ viewport: { width, height: 700 } })
    const login = await guest.newPage()
    await login.goto('/login')
    await expectNoSideScroll(login)
    await guest.close()
  })
}

test('the manifest and icons open without a session', async ({ request, page }) => {
  const manifest = await request.get('/manifest.webmanifest')
  expect(manifest.headers()['content-type']).toContain('application/manifest+json')
  const { icons, name, display } = await manifest.json()
  expect({ name, display }).toEqual({ name: 'Порція — щоденник харчування', display: 'standalone' })
  await page.goto('/login')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest')
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
  for (const path of [...icons.map(({ src }: { src: string }) => src), apple!]) {
    const icon = await request.get(path)
    expect(icon.status()).toBe(200)
    expect(icon.headers()['content-type']).toBe('image/png')
  }
  await expect(page.getByText('Як додати на Початковий екран')).toBeVisible()
})
