import { expect, test } from './fixture';
import { Player } from './player';

// Every other browser test relies on the fixture to notice faults.
test.describe('the shared fixture notices', () => {
  test.beforeEach(({ faults }) => faults.allow(/./));

  test('a request to another origin, which the page policy blocks', async ({ page, faults }) => {
    await new Player(page).open();
    const reached = await page.evaluate(() => fetch('https://example.com/').then(() => true, () => false));
    expect(reached).toBe(false);
    await expect.poll(() => faults.seen().join('\n')).toContain('policy violation: connect-src https://example.com');
  });

  test('a missing picture', async ({ page, faults }) => {
    await page.route('**/cards/QS.svg', (route) => route.fulfill({ status: 404 }));
    await new Player(page).open();
    await expect.poll(() => faults.seen().join('\n')).toMatch(/missing: .*QS\.svg/);
  });

  test('an error on the page', async ({ page, faults }) => {
    await new Player(page).open();
    await page.evaluate(() => {
      setTimeout(() => {
        throw new Error('raised by the test');
      });
    });
    await expect.poll(() => faults.seen().join('\n')).toContain('page error: raised by the test');
  });
});
