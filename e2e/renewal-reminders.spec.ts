import { expect, test } from '@playwright/test'

const FAMILY_MOBILE = '9988776655'
const FIXED_OTP = '123456'

async function familyLogin(page: import('@playwright/test').Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Family' }).click()
  await page.locator('input[inputmode="numeric"]').first().fill(FAMILY_MOBILE)
  await page.getByRole('button', { name: /continue/i }).click()
  const otp = page.locator('input[autocomplete="one-time-code"]')
  await expect(otp).toBeVisible({ timeout: 15_000 })
  await otp.fill(FIXED_OTP)
  await page.getByRole('button', { name: /verify/i }).click()
  await expect(page).toHaveURL(/\/family/, { timeout: 20_000 })
}

test.describe('Policy renewal reminders UI', () => {
  test('family dashboard shows renewals and opens notifications', async ({ page }) => {
    await familyLogin(page)
    await expect(page.getByText(/Renewal Reminders|పునరుద్ధరణ గుర్తులు/i).first()).toBeVisible()

    await page.getByRole('link', { name: /Notifications|నోటిఫికేషన్లు/i }).first().click()
    await expect(page).toHaveURL(/\/family\/notifications/)
    await expect(page.getByRole('heading', { name: /Notifications|నోటిఫికేషన్లు/i })).toBeVisible()
  })

  test('dedicated renewal reminders page loads', async ({ page }) => {
    await familyLogin(page)
    await page.goto('/family/renewal-reminders')
    await expect(page.getByRole('heading', { name: /Renewal Reminders|పునరుద్ధరణ గుర్తులు/i })).toBeVisible()
  })

  test('mobile width keeps renewals readable', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 })
    await familyLogin(page)
    await page.goto('/family/renewal-reminders')
    await expect(page.getByRole('heading', { name: /Renewal Reminders|పునరుద్ధరణ గుర్తులు/i })).toBeVisible()
  })
})
