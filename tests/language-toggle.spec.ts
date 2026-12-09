import { test, expect } from './test'
import AxeBuilder from '@axe-core/playwright'
import type { Page } from '@playwright/test'

const hindi = (page: Page) => page.getByRole('button', { name: 'हिंदी (Hindi)' }).first()
const english = (page: Page) => page.getByRole('button', { name: 'English', exact: true }).first()
const lang = (page: Page) => page.evaluate(() => document.documentElement.lang)

test('intro: switch to Hindi, persist across reload and navigation, restore English exactly', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your time.')
  const heads = () => page.locator('h1, h2, header nav a').allInnerTexts()
  const englishText = await heads()
  await hindi(page).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('आपका समय')
  expect(await lang(page)).toBe('hi')
  expect(await page.evaluate(() => localStorage.getItem('sevasetu-lang'))).toBe('hi')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('आपका समय')
  expect(await lang(page)).toBe('hi')
  await page.goto('/login')
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/Welcome back$/)
  expect(await lang(page)).toBe('hi')
  await page.goto('/')
  await english(page).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your time.')
  expect(await lang(page)).toBe('en')
  expect(await heads()).toEqual(englishText)
})

test('Hindi carries into the signed-in dashboard and Saathi thread is not translated', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sevasetu-lang', 'hi'))
  await page.goto('/login')
  await page.getByRole('button', { name: /आरव|Aarav/ }).first().click()
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  await expect(page.getByText('नमस्ते,').first()).toBeVisible()
  expect(await lang(page)).toBe('hi')
  await expect(page.locator('.sv-langbar').getByRole('button', { name: 'English', exact: true })).toBeVisible()
  await page.goto('/saathi')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('साथी')
  // A user message stays exactly as typed.
  const box = page.getByRole('textbox').first()
  await box.fill('Find my project')
  await page.keyboard.press('Enter')
  await expect(page.locator('.chat-row.user .chat-bubble').first()).toContainText('Find my project')
  await english(page).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Saathi')
})

test('toggle is visible and does not overflow at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  for (const path of ['/', '/login', '/projects']) {
    await page.goto(path)
    const btn = hindi(page)
    await expect(btn).toBeVisible()
    const box = (await btn.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(375)
    expect(box.height).toBeGreaterThanOrEqual(40)
    await btn.click()
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over, path).toBeLessThanOrEqual(1)
    await english(page).click()
  }
  // Signed-in top bar.
  await page.goto('/login')
  await page.getByRole('button', { name: /Aarav/ }).first().click()
  await expect(page).toHaveURL(/volunteer\/dashboard/)
  const top = page.locator('.sv-topbar')
  await expect(top.getByRole('button', { name: 'हिंदी (Hindi)' })).toBeVisible()
  const right = await top.evaluate((el) => Math.max(...[...el.querySelectorAll('button')].map((b) => b.getBoundingClientRect().right)))
  expect(right).toBeLessThanOrEqual(375)
})

test('axe finds no new violations on a Hindi page', async ({ page }) => {
  await page.goto('/projects')
  const base = (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)
  await hindi(page).click()
  await expect(page.getByRole('link', { name: 'लॉग इन' }).first()).toBeVisible()
  const hi = (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)
  expect(hi.filter((id) => !base.includes(id))).toEqual([])
})
