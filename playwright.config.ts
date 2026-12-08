import { defineConfig, devices } from '@playwright/test'
const port = Number(process.env.PW_PORT ?? 5180)
export default defineConfig({
  testDir: './tests',
  timeout: 90000,
  expect: { timeout: 15000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 1000 } },
    },
  ],
  webServer: {
    command: `npm run dev -- --port ${port} --strictPort${process.env.PW_PORT ? ' --bypass-lock' : ''}`,
    url: `http://127.0.0.1:${port}`,
    reuseExistingServer: true,
  },
})
