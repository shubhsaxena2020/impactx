import { test as base, expect } from '@playwright/test'
import { fixture } from './fixtures/agents'

// Every browser test is independent of model availability, including simulated incoming calls.
export const test = base.extend<{ agentMock: void }>({
  agentMock: [
    async ({ page }, use) => {
      await page.route('**/api/agent', (route) =>
        route.fulfill({ json: fixture(route.request().postDataJSON()) }),
      )
      await use()
    },
    { auto: true },
  ],
})
export { expect }
