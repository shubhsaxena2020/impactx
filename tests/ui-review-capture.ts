import { expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { mkdir, writeFile } from 'node:fs/promises'

// Opt-in evidence capture. Normal suite runs do not regenerate review artifacts.
export async function reviewCapture(page: Page, name: string, fullPage = true) {
  const phase = process.env.CODEX_SHOTS
  if (!phase) return false
  if (!['before', 'after'].includes(phase)) throw new Error('CODEX_SHOTS must be before or after')
  const dir = `docs/upwork-ui/shots/codex-${phase}`
  await mkdir(dir, { recursive: true })
  await page.evaluate(() => document.fonts.ready)
  // Motion animates opacity in JS even under reduced motion. Include staggered cards.
  await page.waitForTimeout(800)
  if (fullPage) await page.evaluate(() => window.scrollTo(0, 0))
  await page.screenshot({ path: `${dir}/${name}.png`, fullPage })
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  const audit = {
    url: new URL(page.url()).pathname,
    viewport: page.viewportSize(),
    overflow: await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    violations: axe.violations.map((v) => ({
      id: v.id, impact: v.impact,
      nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
    })),
  }
  await writeFile(`${dir}/${name}.json`, JSON.stringify(audit, null, 2) + '\n')
  if (phase === 'after') {
    expect.soft(audit.overflow, name).toBe(false)
    expect.soft(audit.violations.filter((v) => ['serious', 'critical'].includes(v.impact ?? '')), name).toEqual([])
  }
  return true
}
