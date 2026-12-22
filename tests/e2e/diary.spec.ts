import type { Page } from '@playwright/test'
import { day, expect, logIn, test } from './support'
import { addNewMeal, meals, pickSource } from './steps'

test('E01 the owner logs in, creates an apple and records two snacks', async ({ page }) => {
  await logIn(page)
  await addNewMeal(page, 'Перекус')
  await expect(page.getByLabel('Дата')).toHaveValue(day())
  await expect(page.getByLabel('Час')).toHaveValue(/^\d\d:\d\d$/)

  await page.getByRole('button', { name: 'Додати продукт або страву' }).click()
  await page.getByRole('button', { name: 'Новий продукт' }).click()
  await page.getByLabel('Назва').fill('Яблуко')
  await page.getByLabel('Калорії, ккал').fill('52')
  await page.getByLabel('Білки, г').fill('0,3')
  await page.getByLabel('Жири, г').fill('0.2')
  await page.getByLabel('Вуглеводи, г').fill('14')
  await page.getByLabel('Вага однієї штуки, г').fill('150')
  await page.getByRole('button', { name: 'Зберегти продукт' }).click()

  const grams = page.getByLabel('Вага порції, г')
  await expect(grams).toBeFocused()
  await page.getByRole('button', { name: '1 шт. ≈ 150 г' }).click()
  await expect(grams).toHaveValue('150')
  await page.getByRole('button', { name: 'Записати' }).click()

  await expect(page).toHaveURL(/\/diary\?/)
  await expect(meals(page)).toHaveCount(1)
  await expect(meals(page).first()).toContainText('78 ккал')
  await page.reload()
  await expect(meals(page).first()).toContainText('150 г')

  await meals(page).first().click()
  await expect(grams).toHaveValue('150')
  await grams.fill('180')
  await page.getByRole('button', { name: 'Записати' }).click()
  await expect(meals(page).first()).toContainText('94 ккал')

  await addNewMeal(page, 'Перекус')
  await pickSource(page, 'Яблуко', { search: false })
  // The last weight is ready and selected, so typing replaces it.
  await expect(grams).toHaveValue('180')
  await expect(grams).toBeFocused()
  await page.keyboard.type('100')
  await expect(grams).toHaveValue('100')
  await page.getByRole('button', { name: 'Записати' }).click()
  await expect(meals(page)).toHaveCount(2)
  await expect(page.getByRole('region', { name: 'Підсумок дня' })).toContainText('146')
})

async function openApple(page: Page) {
  await page.goto('/products/new')
  await page.getByLabel('Назва').fill('Яблуко')
  for (const label of ['Калорії, ккал', 'Білки, г', 'Жири, г', 'Вуглеводи, г']) await page.getByLabel(label).fill('1')
}

test('a lost answer keeps the form and the repeated save makes no duplicate', async ({ owner: page }) => {
  await openApple(page)
  let lost = false
  await page.route('**/products/new', async (route) => {
    if (route.request().method() !== 'POST' || lost) return route.continue()
    lost = true
    // The server saves the product, but the phone never gets the answer.
    await route.fetch()
    await route.abort()
  })
  await page.getByRole('button', { name: 'Зберегти продукт' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Не вдалося підтвердити запис' })).toBeVisible()
  await expect(page.getByLabel('Назва')).toHaveValue('Яблуко')
  await page.getByRole('button', { name: 'Повторити запис' }).click()
  await expect(page).toHaveURL(/\/products$/)
  await expect(page.getByRole('link', { name: 'Яблуко' })).toHaveCount(1)
})

test('leaving a changed form needs a confirmation', async ({ owner: page }) => {
  await page.goto('/products')
  await page.getByRole('link', { name: 'Новий продукт' }).click()
  await page.getByLabel('Назва').fill('Яблуко')
  await page.getByRole('button', { name: 'Назад' }).click()
  await page.getByRole('button', { name: 'Продовжити редагування' }).click()
  await expect(page.getByLabel('Назва')).toHaveValue('Яблуко')
  // The back gesture. `page.goBack()` would wait for a navigation that the form stops.
  await page.evaluate(() => history.back())
  await expect(page.getByRole('alertdialog')).toBeVisible()
  await page.getByRole('button', { name: 'Відкинути зміни' }).click()
  await expect(page).toHaveURL(/\/products$/)
})
