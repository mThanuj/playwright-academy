import { goToStep, setCode } from './helpers.ts';
import { expect, test } from './fixtures.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('/lessons/first-program');
});

test('runs a lesson example in the sandbox', async ({ page }) => {
  await goToStep(page, /Observe/);
  await page.getByRole('button', { name: 'Run example' }).first().click();
  await expect(page.getByText('Hello, Playwright!').last()).toBeVisible();
});

test('explains an infinite loop and a syntax error', async ({ page }) => {
  await goToStep(page, /Guided practice: Your first program/);
  await setCode(page, 'Code for Say hello', 'while (true) {}');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByText(/ran for more than 3 seconds/)).toBeVisible({ timeout: 20_000 });
  await setCode(page, 'Code for Say hello', 'console.log("Hello');
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.getByText(/SyntaxError/)).toBeVisible();
  await expect(page.getByText(/quote that was opened but not closed/)).toBeVisible();
});
