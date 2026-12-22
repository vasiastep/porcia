import { expect, logIn, test } from './support'

test('the owner opens an empty diary and leaves no private page behind after logout', async ({ page }) => {
  await page.goto('/diary')
  await expect(page).toHaveURL(/\/login$/)

  await logIn(page)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Сьогодні')
  await expect(page.getByText('За цей день ще немає записів')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Наступний день' })).toBeDisabled()

  await page.goto('/login')
  await expect(page).toHaveURL(/\/diary/)

  await page.getByRole('link', { name: 'Попередній день' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Вчора')
  await page.getByRole('button', { name: 'Обліковий запис' }).click()
  await page.getByRole('menuitem', { name: 'Вийти' }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goBack()
  await expect(page.getByLabel('Електронна пошта')).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Порція')
})

test('a wrong password gives one message and keeps the address', async ({ page }) => {
  await page.goto('/login')
  await page.getByLabel('Електронна пошта').fill('someone@example.test')
  await page.getByLabel('Пароль', { exact: true }).fill('a wrong password')
  await page.getByRole('button', { name: 'Увійти' }).click()
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Неправильна адреса або пароль')
  await expect(page.getByLabel('Електронна пошта')).toHaveValue('someone@example.test')
  await expect(page.getByLabel('Пароль', { exact: true })).toHaveValue('')
})
