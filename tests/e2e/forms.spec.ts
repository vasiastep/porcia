import type { Page } from '@playwright/test'
import { APPLE, BREAD, PUMPKIN } from '../support/samples'
import { addNewMeal, addProductLine, fillProduct, pickSource } from './steps'
import { day, expect, seed, test } from './support'

/** Holds the next Server Action until `release` is called. */
async function holdSave(page: Page) {
  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  let arrived = () => {}
  const sent = new Promise<void>((resolve) => {
    arrived = resolve
  })
  let used = false
  await page.route('**/*', async (route) => {
    if (route.request().method() !== 'POST' || used) return route.fallback()
    used = true
    arrived()
    await released
    await route.continue()
  })
  return { sent, release }
}

const keep = (page: Page) => page.getByRole('button', { name: 'Продовжити редагування' }).click()
const discard = (page: Page) => page.getByRole('button', { name: 'Відкинути зміни' }).click()
/** The back gesture. `page.goBack()` would wait for a navigation that the form stops. */
const swipeBack = (page: Page) => page.evaluate(() => history.back())

test('a filled form in the panel is not lost without a question', async ({ owner: page }) => {
  await page.goto('/diary')
  await page.getByRole('link', { name: 'Додати прийом їжі' }).click()
  await page.getByRole('button', { name: 'Додати продукт або страву' }).click()
  const panel = page.getByRole('dialog')
  await panel.getByRole('button', { name: 'Разова порція' }).click()
  await panel.getByLabel('Назва').fill('Торт')
  await panel.getByRole('button', { name: 'Закрити' }).click()
  await keep(page)
  await expect(panel.getByLabel('Назва')).toHaveValue('Торт')
  await swipeBack(page)
  await expect(page.getByRole('alertdialog')).toHaveCount(1)
  await keep(page)
  await panel.getByRole('button', { name: 'До пошуку' }).click()
  await discard(page)
  await expect(panel.getByRole('searchbox')).toBeVisible()

  await panel.getByRole('button', { name: 'Новий продукт' }).click()
  await panel.getByLabel('Назва').fill('Груша')
  await page.keyboard.press('Escape')
  await discard(page)
  await expect(panel).toHaveCount(0)
  await expect(page).toHaveURL(/\/diary\/new/)
})

test('a late answer of a closed panel does not touch the meal', async ({ owner: page, db }) => {
  await seed(db).product('Хліб', BREAD)
  await page.goto('/diary/new')
  await page.getByRole('button', { name: 'Додати продукт або страву' }).click()
  const panel = page.getByRole('dialog')
  await panel.getByRole('button', { name: 'Новий продукт' }).click()
  await panel.getByLabel('Назва').fill('Яблуко')
  const save = await holdSave(page)
  await fillProduct(panel, APPLE)
  await save.sent
  await panel.getByRole('button', { name: 'Закрити' }).click()
  await discard(page)
  await pickSource(page, 'Хліб')
  const bread = page.getByRole('listitem', { name: 'Хліб' })
  await bread.getByLabel('Вага порції, г').fill('40')
  save.release()
  await expect.poll(() => db.collection('products').countDocuments({ name: 'Яблуко' })).toBe(1)
  await page.waitForTimeout(500)
  await expect(bread.getByLabel('Вага порції, г')).toHaveValue('40')
  await expect(page.getByRole('list', { name: 'Порції' }).getByRole('listitem')).toHaveCount(1)
})

test('the fields are locked while the meal is being saved', async ({ owner: page, db }) => {
  const bread = await seed(db).product('Хліб', BREAD)
  const meal = await seed(db).meal(day(-1), '13:00', 'lunch', [{ kind: 'product', ...bread, grams: 40 }])
  await page.goto(`/diary/${meal}`)
  const weight = page.getByLabel('Вага порції, г')
  await weight.fill('50')
  const save = await holdSave(page)
  await page.getByRole('button', { name: 'Записати' }).click()
  await save.sent
  await expect(page.locator('form [inert]')).toHaveCount(1)
  await page.evaluate(() => document.querySelector<HTMLInputElement>('[id="portions.0.grams"]')!.focus())
  await page.keyboard.type('9')
  await expect(page.locator('[id="portions.0.grams"]')).toHaveValue('50')
  save.release()
  await expect(page).toHaveURL(new RegExp(`date=${day(-1)}`))
  await expect(page.getByText('50 г')).toBeVisible()
})

test('a corrected product that was stored before leads to the stored record', async ({ owner: page, db }) => {
  await page.goto('/products/new')
  await page.getByLabel('Назва').fill('Яблуко')
  let lost = false
  await page.route('**/products/new', async (route) => {
    if (route.request().method() !== 'POST' || lost) return route.fallback()
    lost = true
    await route.fetch()
    await route.abort()
  })
  await fillProduct(page, APPLE)
  await expect(page.getByRole('button', { name: 'Повторити запис' })).toBeVisible()
  await page.getByLabel('Калорії, ккал').fill('60')
  await page.getByRole('button', { name: 'Повторити запис' }).click()
  await page.getByRole('link', { name: 'Відкрити збережений продукт' }).click()
  await discard(page)
  await expect(page.getByLabel('Калорії, ккал')).toHaveValue('52')
  expect(await db.collection('products').countDocuments({ name: 'Яблуко' })).toBe(1)
})

test('a saved product and a saved recipe return to their lists without a question', async ({ owner: page }) => {
  await page.goto('/products')
  await page.getByRole('link', { name: 'Новий продукт' }).click()
  await page.getByLabel('Назва').fill('Яблуко')
  await fillProduct(page, APPLE)
  await expect(page).toHaveURL(/\/products$/)

  await page.goto('/dishes?tab=recipes')
  await page.getByRole('link', { name: 'Новий рецепт' }).click()
  await page.getByLabel('Назва').fill('Компот')
  await addProductLine(page, 'Яблуко', '300')
  await page.getByRole('button', { name: 'Зберегти рецепт' }).click()
  await expect(page).toHaveURL(/\/dishes\?tab=recipes$/)
  await expect(page.getByRole('link', { name: 'Компот' })).toBeVisible()
})

test('a form saved after a stopped back gesture returns to the page before it', async ({ owner: page }) => {
  // The diary comes before the list, so a return that goes one page too far ends there.
  await page.goto('/diary')
  await page.getByRole('link', { name: 'Продукти' }).click()
  await page.getByRole('link', { name: 'Новий продукт' }).click()
  await page.getByLabel('Назва').fill('Яблуко')
  await swipeBack(page)
  await keep(page)
  await fillProduct(page, APPLE)
  await expect(page).toHaveURL(/\/products$/)
  await expect(page.getByRole('link', { name: 'Яблуко' })).toBeVisible()
})

test('changes discarded at the second back gesture lead to the page before the form', async ({ owner: page }) => {
  await page.goto('/diary')
  await page.getByRole('link', { name: 'Продукти' }).click()
  await page.getByRole('link', { name: 'Новий продукт' }).click()
  await page.getByLabel('Назва').fill('Яблуко')
  await swipeBack(page)
  await keep(page)
  await swipeBack(page)
  await discard(page)
  await expect(page).toHaveURL(/\/products$/)
})

test('the card of a dish saved after a stopped back gesture returns to the list', async ({ owner: page, db }) => {
  await seed(db).product('Гарбуз', PUMPKIN)
  await page.goto('/diary')
  await page.getByRole('link', { name: 'Страви' }).click()
  await page.getByRole('link', { name: 'Нова страва' }).click()
  await page.getByLabel('Назва').fill('Пюре')
  await addProductLine(page, 'Гарбуз', '300')
  await page.getByLabel('Вага готової страви, г').fill('350')
  await swipeBack(page)
  await keep(page)
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click()
  await expect(page).toHaveURL(/\/dishes\/[0-9a-f-]+$/)
  await page.getByRole('button', { name: 'Назад' }).click()
  await expect(page).toHaveURL(/\/dishes$/)
})

test('a link that clears the search also clears the field', async ({ owner: page, db }) => {
  await seed(db).product('Яблуко', APPLE)
  await page.goto('/products')
  const search = page.getByRole('searchbox')
  await search.pressSequentially('чізк', { delay: 120 })
  await expect(page).toHaveURL(/q=/)
  await expect(search).toHaveValue('чізк')
  await page.getByRole('link', { name: 'Очистити пошук' }).click()
  await expect(page.getByRole('link', { name: 'Яблуко' })).toBeVisible()
  await expect(search).toHaveValue('')
})

test('after editing a dish one step back leads to the list, and its card fills in the last weight', async ({ owner: page, db }) => {
  const pumpkin = await seed(db).product('Гарбуз', PUMPKIN)
  const dish = await seed(db).dish('Пюре', day(), 350, [{ ...pumpkin, grams: 400 }])
  await page.goto('/dishes')
  await page.getByRole('link', { name: 'Пюре' }).click()
  await page.getByRole('link', { name: 'Редагувати' }).click()
  await page.getByLabel('Вага готової страви, г').fill('360')
  await page.getByRole('button', { name: 'Зберегти', exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/dishes/${dish}$`))
  // The message lies over the button for four seconds and must not take the touch.
  await expect(page.getByText('Страву збережено')).toBeVisible()
  await page.getByRole('button', { name: 'Назад' }).click({ timeout: 2_000 })
  await expect(page).toHaveURL(/\/dishes$/)
  // Leaving while the list is still loading would bring the page back to it.
  await expect(page.getByRole('link', { name: 'Пюре' })).toBeVisible()

  await page.goto('/diary')
  await addNewMeal(page, 'Обід')
  await pickSource(page, 'Пюре')
  await page.getByLabel('Вага порції, г').fill('150')
  await page.getByRole('button', { name: 'Записати' }).click()
  await expect(page.getByText('150 г')).toBeVisible()
  await page.goto(`/dishes/${dish}`)
  await page.getByRole('link', { name: 'Додати до прийому їжі' }).click()
  await expect(page.getByLabel('Вага порції, г')).toHaveValue('150')
})

test('the form waits until the copied dish opens', async ({ owner: page, db }) => {
  const pumpkin = await seed(db).product('Гарбуз', PUMPKIN)
  await seed(db).dish('Пюре', day(-1), 350, [{ ...pumpkin, grams: 400 }])
  await page.goto('/dishes/new')
  let release = () => {}
  const released = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/dishes/new?from=**', async (route) => {
    await released
    await route.continue()
  })
  await page.getByRole('button', { name: 'Скопіювати склад' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Пюре' }).click()
  await expect(page.getByText('Копіюю склад…')).toBeVisible()
  release()
  await expect(page.getByLabel('Назва')).toHaveValue('Пюре')
  await expect(page.getByRole('dialog')).toHaveCount(0)
})

test('a failed logout is reported', async ({ owner: page }) => {
  await page.goto('/diary')
  let offline = true
  await page.route('**/*', (route) => (offline && route.request().method() === 'POST' ? route.abort() : route.fallback()))
  await page.getByRole('button', { name: 'Обліковий запис' }).click()
  await page.getByRole('menuitem', { name: 'Вийти' }).click()
  await expect(page.getByText('Не вдалося вийти')).toBeVisible()
  offline = false
  await page.getByRole('button', { name: 'Обліковий запис' }).click()
  await page.getByRole('menuitem', { name: 'Вийти' }).click()
  await expect(page).toHaveURL(/\/login/)
})
