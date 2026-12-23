import type { Locator, Page } from '@playwright/test'

export type MealTypeName = 'Сніданок' | 'Обід' | 'Перекус' | 'Вечеря'

export const meals = (page: Page) => page.getByRole('list', { name: 'Прийоми їжі' }).getByRole('listitem')

export async function addNewMeal(page: Page, type: MealTypeName) {
  await page.getByRole('link', { name: 'Додати прийом їжі' }).click()
  await page.getByText(type, { exact: true }).click()
}

/** Finds a source in the panel and picks it. `text` can hold a part of the second line, such as the date. */
export async function pickSource(page: Page, name: string, { search = true, text = '' } = {}) {
  await page.getByRole('button', { name: 'Додати продукт або страву' }).click()
  const panel = page.getByRole('dialog')
  if (search) await panel.getByRole('searchbox').fill(name)
  await panel.getByRole('list', { name: 'Результати' }).getByRole('button', { name }).filter({ hasText: text }).click()
}

export const total = (page: Page) => page.getByRole('region', { name: 'Підсумок дня' })

/** Adds a known product to the form of a dish or a recipe and enters its weight. */
export async function addProductLine(page: Page, name: string, grams: string) {
  await page.getByRole('button', { name: 'Додати продукт' }).click()
  const panel = page.getByRole('dialog')
  await panel.getByRole('searchbox').fill(name)
  await panel.getByRole('list', { name: 'Результати' }).getByRole('button', { name }).click()
  await page.getByRole('listitem', { name }).getByLabel('Вага, г').fill(grams)
}

type Values = { kcal: number; proteinG: number; fatG: number; carbsG: number }

export async function fillNutrition(scope: Page | Locator, values: Values) {
  await scope.getByLabel('Калорії, ккал').fill(String(values.kcal))
  await scope.getByLabel('Білки, г').fill(String(values.proteinG))
  await scope.getByLabel('Жири, г').fill(String(values.fatG))
  await scope.getByLabel('Вуглеводи, г').fill(String(values.carbsG))
}

export async function fillProduct(scope: Page | Locator, values: Values) {
  await fillNutrition(scope, values)
  await scope.getByRole('button', { name: 'Зберегти продукт' }).click()
}
