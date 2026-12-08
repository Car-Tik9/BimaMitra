import { expect, test } from '@playwright/test'

const WORKER_MOBILE = '9876543210'
const FAMILY_MOBILE = '9988776655'
const FIXED_OTP = '123456'

async function completeOtp(page: import('@playwright/test').Page) {
  const otp = page.locator('input[autocomplete="one-time-code"]')
  await expect(otp).toBeVisible({ timeout: 15_000 })
  await otp.fill(FIXED_OTP)
  await page.getByRole('button', { name: /verify/i }).click()
}

test.describe('Field Worker Assist UI', () => {
  test('authorised worker can log in and open dashboard', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Field Worker' }).click()
    await page.locator('input[inputmode="numeric"]').first().fill(WORKER_MOBILE)
    await page.getByRole('button', { name: /continue/i }).click()
    await completeOtp(page)

    await expect(page).toHaveURL(/\/field-worker\/dashboard/, { timeout: 20_000 })
    await expect(page.getByRole('link', { name: /Add New Family/i })).toBeVisible()
    await expect(page.getByRole('link', { name: /Find a Family/i })).toBeVisible()
  })

  test('family cannot open field worker dashboard by URL', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Family' }).click()
    await page.locator('input[inputmode="numeric"]').first().fill(FAMILY_MOBILE)
    await page.getByRole('button', { name: /continue/i }).click()
    await completeOtp(page)
    await expect(page).toHaveURL(/\/family/, { timeout: 20_000 })

    await page.goto('/field-worker/dashboard')
    await expect(page).not.toHaveURL(/\/field-worker\/dashboard$/)
  })

  test('unauthorised worker mobile is denied', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Field Worker' }).click()
    await page.locator('input[inputmode="numeric"]').first().fill('9000000000')
    await page.getByRole('button', { name: /continue/i }).click()
    await expect(page.getByRole('heading', { name: /not authorised/i })).toBeVisible({
      timeout: 15_000,
    })
  })

  test('add new family form is reachable for signed-in worker', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'Field Worker' }).click()
    await page.locator('input[inputmode="numeric"]').first().fill(WORKER_MOBILE)
    await page.getByRole('button', { name: /continue/i }).click()
    await completeOtp(page)
    await expect(page).toHaveURL(/\/field-worker\/dashboard/, { timeout: 20_000 })

    await page.getByRole('link', { name: /Add New Family/i }).click()
    await expect(page).toHaveURL(/\/field-worker\/families\/new/)
    await expect(page.getByLabel(/name/i).first()).toBeVisible()
    await expect(page.getByText(/family agrees|registration|consent/i).first()).toBeVisible()
  })
})
