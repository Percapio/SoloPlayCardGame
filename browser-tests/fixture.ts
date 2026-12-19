import { expect, test as base } from '@playwright/test';

export interface PageFaults {
  // Accepts faults whose text matches; every other fault still fails the test.
  allow(pattern: RegExp): void;
  seen(): readonly string[];
}

// Browsers report some faults, such as policy violations in Firefox, a moment after they happen.
const REPORTING_TIME = 100;

// Fails any test whose page logs an error, throws, breaks the page policy, misses a file or contacts
// another origin.
export const test = base.extend<{ faults: PageFaults }>({
  faults: [
    async ({ page, baseURL }, use) => {
      const seen: string[] = [];
      const allowed: RegExp[] = [];
      page.on('console', (message) => {
        if (message.type() === 'error') seen.push(`console: ${message.text()} ${message.location().url}`);
      });
      page.on('pageerror', (error) => seen.push(`page error: ${error.message}`));
      page.on('request', (request) => {
        if (new URL(request.url()).origin !== baseURL) seen.push(`other origin: ${request.url()}`);
      });
      page.on('requestfailed', (request) => seen.push(`request failed: ${request.url()}`));
      page.on('response', (response) => {
        if (response.status() >= 400) seen.push(`missing: ${response.url()}`);
      });
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (violation) => {
          console.error(`policy violation: ${violation.violatedDirective} ${violation.blockedURI}`);
        });
      });
      await use({ allow: (pattern) => allowed.push(pattern), seen: () => seen });
      await page.waitForTimeout(REPORTING_TIME);
      expect(seen.filter((fault) => !allowed.some((pattern) => pattern.test(fault)))).toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
