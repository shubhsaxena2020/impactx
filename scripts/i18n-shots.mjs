// Screenshots key pages in Hindi at 1440 and 375 and reports horizontal overflow.
// Usage: PW_PORT=5199 node scripts/i18n-shots.mjs <outDir> [en|hi]
import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const port = process.env.PW_PORT ?? '5199'
const out = process.argv[2] ?? 'shots'
const lang = process.argv[3] ?? 'hi'
const base = `http://127.0.0.1:${port}`
fs.mkdirSync(out, { recursive: true })

const publicPages = [
  ['intro', '/'],
  ['login', '/login'],
  ['signup', '/signup'],
  ['signup-volunteer', '/signup/volunteer'],
  ['projects-public', '/projects'],
]
const volunteerPages = [
  ['v-dashboard', '/volunteer/dashboard'],
  ['v-projects', '/projects'],
  ['v-project', '/projects/project-1'],
  ['v-saathi', '/saathi'],
  ['v-commitments', '/volunteer/commitments'],
  ['v-certificates', '/volunteer/certificates'],
  ['v-onboarding', '/volunteer/onboarding'],
]
const orgPages = [
  ['o-dashboard', '/org/dashboard'],
  ['o-post', '/org/post'],
  ['o-projects', '/org/projects'],
  ['o-team', '/org/team'],
]

const browser = await chromium.launch()
const report = []
for (const [w, h] of [
  [1440, 1000],
  [375, 812],
]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } })
  await ctx.addInitScript((l) => localStorage.setItem('sevasetu-lang', l), lang)
  const page = await ctx.newPage()
  const shot = async (name, url) => {
    await page.goto(base + url, { waitUntil: 'networkidle' }).catch(() => {})
    await page.waitForTimeout(1200)
    const over = await page.evaluate(() => {
      const de = document.documentElement
      const bad = []
      if (de.scrollWidth > de.clientWidth + 1) {
        for (const el of document.querySelectorAll('body *')) {
          const r = el.getBoundingClientRect()
          if (r.right > de.clientWidth + 1 && r.width > 0 && getComputedStyle(el).position !== 'fixed') {
            bad.push(`${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)} right=${Math.round(r.right)}`)
            if (bad.length > 4) break
          }
        }
      }
      return { sw: de.scrollWidth, cw: de.clientWidth, bad }
    })
    if (over.sw > over.cw + 1) report.push(`OVERFLOW ${w} ${name}: ${over.sw}>${over.cw} ${over.bad.join(' | ')}`)
    await page.screenshot({ path: path.join(out, `${name}-${w}.png`), fullPage: name !== 'intro' })
  }
  for (const [n, u] of publicPages) await shot(n, u)
  await page.goto(base + '/login')
  await page.getByRole('button', { name: /Aarav|आरव/ }).first().click()
  await page.waitForTimeout(800)
  for (const [n, u] of volunteerPages) await shot(n, u)
  await page.goto(base + '/login')
  await page.getByRole('button', { name: /Ritika|रितिका/ }).first().click()
  await page.waitForTimeout(800)
  for (const [n, u] of orgPages) await shot(n, u)
  await ctx.close()
}
await browser.close()
console.log(report.length ? report.join('\n') : 'no horizontal overflow')
