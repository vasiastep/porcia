import { APPLE, BREAD, CARROT, PUMPKIN } from '../support/samples'
import { meals, pickSource, total } from './steps'
import { day, expect, seed, test } from './support'

const productLine = (product: { productId: string; productVersion: number; name: string; per100: typeof APPLE }, grams: number) => ({
  kind: 'product', ...product, grams,
})

test('E03 the last portion of yesterday’s soup finishes only that soup', async ({ owner: page, db }) => {
  const pumpkin = await seed(db).product('Гарбуз', PUMPKIN)
  await seed(db).product('Хліб', BREAD)
  await seed(db).dish('Крем-суп', day(-1), 1200, [{ ...pumpkin, grams: 1000 }])
  await seed(db).dish('Крем-суп', day(), 1450, [{ ...pumpkin, grams: 1000 }])
  await page.goto('/diary/new')
  await page.getByText('Обід', { exact: true }).click()
  await pickSource(page, 'Крем-суп', { text: 'вчора' })
  await page.getByLabel('Вага порції, г').fill('250')
  await pickSource(page, 'Хліб')
  await page.getByRole('listitem', { name: 'Хліб' }).getByLabel('Вага порції, г').fill('40')
  await page.getByText('Остання порція').click()
  await page.getByRole('button', { name: 'Записати' }).click()
  // 260 kcal in 1200 g gives 54 kcal, the bread adds 100.
  await expect(total(page)).toContainText(/154\s*ккал/)

  await page.getByRole('link', { name: 'Додати прийом їжі' }).click()
  await page.getByRole('button', { name: 'Додати продукт або страву' }).click()
  const results = page.getByRole('dialog').getByRole('list', { name: 'Результати' })
  await page.getByRole('dialog').getByRole('searchbox').fill('крем')
  await expect(results.getByRole('listitem')).toHaveCount(1)
  await expect(results).toContainText('сьогодні')

  await page.goto('/dishes?tab=finished')
  await expect(page.getByRole('list', { name: 'Закінчилися' }).getByRole('listitem')).toHaveCount(1)
  await expect(page.getByRole('list', { name: 'Закінчилися' })).toContainText('вчора')
  await page.getByRole('link', { name: 'Крем-суп' }).click()
  await page.getByRole('button', { name: 'Повернути в наявність' }).click()
  await expect(page.getByRole('button', { name: 'Закінчилася' })).toBeVisible()
})

test('E04 a copied lunch names the missing soup and never changes the original', async ({ owner: page, db }) => {
  const pumpkin = await seed(db).product('Гарбуз', PUMPKIN)
  const bread = await seed(db).product('Хліб', BREAD)
  const oldSoup = await seed(db).dish('Крем-суп', day(-3), 1200, [{ ...pumpkin, grams: 1000 }])
  await db.collection('dishes').updateOne({ _id: oldSoup as never }, { $set: { status: 'finished' } })
  await seed(db).dish('Борщ', day(-1), 1000, [{ ...pumpkin, grams: 1000 }])
  const soupPortion = {
    kind: 'dish', dishId: oldSoup, dishVersion: 1, name: 'Крем-суп', preparedOn: day(-3), cookedWeightG: 1200, grams: 250, per100: PUMPKIN,
  }
  const lunch = await seed(db).meal(day(-2), '13:15', 'lunch', [soupPortion, productLine(bread, 40)])
  await seed(db).meal(day(-1), '08:10', 'breakfast', [productLine(bread, 60)])
  const original = await db.collection('meals').findOne({ _id: lunch as never })

  const openCopy = async () => {
    await page.goto(`/diary/${lunch}`)
    await page.getByRole('button', { name: 'Дії' }).click()
    await page.getByRole('menuitem', { name: 'Копіювати' }).click()
    await expect(page.getByLabel('День копії')).toHaveValue(day())
    await page.getByLabel('День копії').fill(day(-1))
    await page.getByRole('link', { name: 'Відкрити копію' }).click()
    await expect(page.getByRole('region', { name: 'Пропущені страви' })).toContainText('Крем-суп')
    await expect(page.getByLabel('Дата')).toHaveValue(day(-1))
    await expect(page.getByLabel('Час')).toHaveValue('13:15')
  }
  const changeCopy = async () => {
    await page.getByRole('button', { name: 'Вибрати заміну' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Борщ' }).click()
    await page.getByRole('listitem', { name: 'Борщ' }).getByLabel('Вага порції, г').fill('300')
    await page.getByRole('listitem', { name: 'Хліб' }).getByLabel('Вага порції, г').fill('20')
  }
  await openCopy()
  await changeCopy()
  await page.getByRole('button', { name: 'Назад' }).click()
  await page.getByRole('button', { name: 'Відкинути зміни' }).click()
  await expect(page.getByRole('alertdialog')).toHaveCount(0)
  expect(await db.collection('meals').countDocuments()).toBe(2)

  await openCopy()
  await changeCopy()
  await page.getByRole('button', { name: 'Записати' }).click()
  await expect(meals(page)).toHaveCount(2)
  await expect(meals(page).nth(1)).toContainText('Борщ')
  await expect(meals(page).nth(1)).toContainText('20 г')
  expect(await db.collection('meals').findOne({ _id: lunch as never })).toEqual(original)

  await page.goto('/diary')
  await page.getByRole('button', { name: 'Повторити вчорашнє' }).click()
  await page.getByRole('list', { name: 'Прийоми попереднього дня' }).getByRole('link', { name: /Сніданок/ }).click()
  await expect(page.getByLabel('Дата')).toHaveValue(day())
  await expect(page.getByLabel('Час')).toHaveValue('08:10')
  await page.getByRole('button', { name: 'Записати' }).click()
  await expect(meals(page)).toHaveCount(1)
  await expect(total(page)).toContainText(/150\s*ккал/)
})

test('E09 a corrected soup updates two recorded meals only after the choice', async ({ owner: page, db }) => {
  const pumpkin = await seed(db).product('Гарбуз', PUMPKIN)
  const carrot = await seed(db).product('Морква', CARROT)
  const soup = await seed(db).dish('Суп', day(-1), 400, [{ ...pumpkin, grams: 300 }, { ...carrot, grams: 100 }])
  const portion = {
    kind: 'dish', dishId: soup, dishVersion: 1, name: 'Суп', preparedOn: day(-1), cookedWeightG: 400, grams: 200,
    per100: { kcal: 29.75, proteinG: 0.975, fatG: 0.125, carbsG: 7.275 },
  }
  await seed(db).meal(day(-1), '13:00', 'lunch', [portion])
  await seed(db).meal(day(), '00:01', 'lunch', [portion])

  await page.goto(`/dishes/${soup}`)
  await page.getByRole('link', { name: 'Редагувати' }).click()
  await page.getByRole('listitem', { name: 'Гарбуз' }).getByLabel('Вага, г').fill('500')
  const saveDish = page.getByRole('button', { name: 'Зберегти', exact: true })
  await saveDish.click()
  const question = page.getByRole('alertdialog', { name: 'Страву записано у 2 прийомах їжі. Оновити їх?' })
  await expect(question).toContainText('29,8 ккал, стане 42,8 ккал')
  await question.getByRole('button', { name: 'Назад до редагування' }).click()
  await expect(question).toBeHidden()
  await expect(page.getByRole('listitem', { name: 'Гарбуз' }).getByLabel('Вага, г')).toHaveValue('500')
  expect(await db.collection('dishes').findOne({ _id: soup as never })).toMatchObject({ version: 1 })
  expect(await db.collection('meals').countDocuments({ version: 1 })).toBe(2)

  await saveDish.click()
  await question.getByRole('button', { name: 'Оновити записані порції' }).click()
  await expect(page).toHaveURL(new RegExp(`/dishes/${soup}$`))
  // 171 kcal in 400 g, a portion of 200 g has 85.5 kcal.
  for (const offset of [-1, 0]) {
    await page.goto(`/diary?date=${day(offset)}`)
    await expect(total(page)).toContainText(/86\s*ккал/)
  }
  await page.goto('/stats')
  // Two portions of 85,5 kcal, only yesterday is in the average.
  await expect(page.getByRole('row', { name: /^Калорії/ })).toContainText(/86\s*171/)
})

test('a recipe from a dish starts a new cooking, and a used product cannot be deleted', async ({ owner: page, db }) => {
  const pumpkin = await seed(db).product('Гарбуз', PUMPKIN)
  const soup = await seed(db).dish('Суп', day(-1), 400, [{ ...pumpkin, grams: 300 }])
  await page.goto(`/dishes/${soup}`)
  await page.getByRole('button', { name: 'Зберегти як рецепт' }).click()
  await expect(page).toHaveURL(/\/recipes\//)
  await page.getByRole('link', { name: 'Приготувати' }).click()
  await expect(page.getByLabel('Назва')).toHaveValue('Суп')
  await expect(page.getByLabel('Дата приготування')).toHaveValue(day())
  await expect(page.getByRole('listitem', { name: 'Гарбуз' }).getByLabel('Вага, г')).toHaveValue('300')
  await expect(page.getByLabel('Вага готової страви, г')).toHaveValue('')

  await page.goto('/products?q=гарб')
  await page.getByRole('link', { name: 'Гарбуз' }).click()
  await page.getByRole('button', { name: 'Дії' }).click()
  await page.getByRole('menuitem', { name: 'Видалити' }).click()
  await page.getByRole('button', { name: 'Видалити' }).click()
  await expect(page.getByRole('alertdialog')).toContainText('у 1 рецепті і 1 страві')
  await page.getByRole('button', { name: 'Закрити' }).click()
  await page.getByRole('button', { name: 'Назад' }).click()
  await expect(page).toHaveURL(/\/products\?q=/)
  await expect(page.getByLabel('Пошук продукту')).toHaveValue('гарб')

  await page.goto('/dishes?tab=recipes')
  await page.getByRole('link', { name: 'Суп' }).click()
  await page.getByRole('button', { name: 'Дії' }).click()
  await page.getByRole('menuitem', { name: 'Видалити' }).click()
  await page.getByRole('button', { name: 'Видалити' }).click()
  await expect(page.getByText('Тут будуть зразки страв')).toBeVisible()
})

test('a meal changed in another tab shows the difference before saving again', async ({ owner: page, db, context }) => {
  const bread = await seed(db).product('Хліб', BREAD)
  const breakfast = await seed(db).meal(day(-1), '08:10', 'breakfast', [productLine(bread, 60)])
  await page.goto(`/diary/${breakfast}`)
  const other = await context.newPage()
  await other.goto(`/diary/${breakfast}`)
  await other.getByLabel('Вага порції, г').fill('80')
  await other.getByRole('button', { name: 'Записати' }).click()
  await expect(other).toHaveURL(/date=/)

  await page.getByLabel('Вага порції, г').fill('70')
  await page.getByRole('button', { name: 'Записати' }).click()
  const row = page.getByRole('row', { name: /Хліб/ })
  await expect(row).toContainText('80 г')
  await expect(row).toContainText('70 г')
  await page.getByRole('button', { name: 'Залишити моє й перевірити' }).click()
  await page.getByRole('button', { name: 'Записати' }).click()
  await expect(meals(page)).toContainText(['70 г'])
})
