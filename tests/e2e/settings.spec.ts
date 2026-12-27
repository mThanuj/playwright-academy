import { expect, test } from './fixtures.ts';

test('theme choice persists across reloads', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('radio', { name: 'Dark' }).check();
  await expect(page.locator('html')).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator('html')).toHaveClass(/dark/);
});

test('renaming and resetting progress', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('textbox', { name: 'Your name' }).fill('Sam');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  // Opening a lesson page is not enough: the lesson counts as started once the learner moves to a step.
  await page.goto('/lessons/welcome');
  const started = page.waitForResponse(
    (r) => r.url().endsWith('/api/lessons/welcome/progress') && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Next step' }).click();
  await started;
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome back, Sam');
  await page.goto('/settings');
  const reset = page.getByRole('button', { name: /Reset progress/ });
  await expect(reset).toBeDisabled();
  await page.getByRole('textbox', { name: 'Type RESET to confirm' }).fill('RESET');
  await reset.click();
  await expect(page.getByText('Your progress was reset.')).toBeVisible();
});
