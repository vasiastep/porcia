import type { Page } from '@playwright/test'
import { GOAL } from '../support/samples'
import { addNewMeal, fillNutrition, total } from './steps'
import { day, expect, seed, test } from './support'

/** The line of one nutrient in the day card. */
const line = (page: Page, name: string) => total(page).getByRole('listitem').filter({ hasText: name })
const energy = (page: Page) => page.getByLabel('Калорії, ккал')
const save = (page: Page) => page.getByRole('button', { name: 'Зберегти ціль' }).click()

test('E11 a goal entered once shows what is left on every day, a new goal changes only the comparison', async ({ owner: page, db }) => {
  const pizza = { kcal: 1900, proteinG: 80, fatG: 60, carbsG: 200 }
  await seed(db).meal(day(-1), '19:00', 'dinner', [{ kind: 'oneOff', name: 'Піца', total: pizza }])
  await page.goto('/diary')
  await expect(total(page)).toContainText(/0\s*ккал/)
  await total(page).getByRole('link', { name: 'Задати ціль на день' }).click()
  await save(page)
  await expect(page.getByText('Введіть число, більше за 0')).toHaveCount(4)
  await expect(energy(page)).toBeFocused()
  await fillNutrition(page, GOAL)
  await save(page)
  await expect(page).toHaveURL(new RegExp(`/diary\\?date=${day()}`))
  await expect(line(page, 'Калорії')).toContainText('залишилося 2 000 ккал')

  await addNewMeal(page, 'Обід')
  await page.getByRole('button', { name: 'Додати продукт або страву' }).click()
  const panel = page.getByRole('dialog')
  await panel.getByRole('button', { name: 'Разова порція' }).click()
  await panel.getByLabel('Назва').fill('Обід у кафе')
  await fillNutrition(panel, { kcal: 1250, proteinG: 125.5, fatG: 69.96, carbsG: 0 })
  await panel.getByRole('button', { name: 'Готово' }).click()
  await page.getByRole('button', { name: 'Записати' }).click()
  await expect(line(page, 'Калорії')).toContainText('залишилося 750 ккал')
  await expect(line(page, 'Калорії')).toContainText('1 250 з 2 000 ккал')
  await expect(line(page, 'Білки')).toContainText('понад ціль на 5,5 г')
  await expect(line(page, 'Жири')).toContainText('ціль досягнуто')
  await expect(line(page, 'Вуглеводи')).toContainText('залишилося 220 г')

  await page.getByRole('link', { name: 'Попередній день' }).click()
  await expect(line(page, 'Калорії')).toContainText('залишилося 100 ккал')
  await total(page).getByRole('link', { name: 'Змінити ціль' }).click()
  await expect(energy(page)).toHaveValue('2000')
  await energy(page).fill('1800')
  await save(page)
  await expect(page).toHaveURL(new RegExp(`/diary\\?date=${day(-1)}`))
  await expect(line(page, 'Калорії')).toContainText('понад ціль на 100 ккал')
  await expect(line(page, 'Калорії')).toContainText('1 900 з 1 800 ккал')
  await page.getByRole('link', { name: 'Наступний день' }).click()
  await expect(line(page, 'Калорії')).toContainText('залишилося 550 ккал')
  await page.goto('/stats')
  await expect(page.getByRole('row', { name: /^вчора/ }).getByRole('cell')).toHaveText([/^1\s900$/, '80', '60', '200'])
})

test('a goal changed on another device is not replaced without a question', async ({ owner: page, db }) => {
  await seed(db).goal(GOAL)
  await page.goto(`/diary?date=${day()}`)
  await total(page).getByRole('link', { name: 'Змінити ціль' }).click()
  await energy(page).fill('1800')
  await db.collection('goals').updateOne({}, { $set: { 'perDay.kcal': 1900 }, $inc: { version: 1 } })
  await save(page)
  await expect(page.getByRole('row', { name: /^Калорії/ }).getByRole('cell')).toHaveText(['1900', '1800'])
  await page.getByRole('button', { name: 'Залишити моє й перевірити' }).click()
  await expect(energy(page)).toHaveValue('1800')
  await save(page)
  await expect(line(page, 'Калорії')).toContainText('залишилося 1 800 ккал')
  expect(await db.collection('goals').find().toArray()).toMatchObject([{ version: 3, perDay: { ...GOAL, kcal: 1800 } }])
})
