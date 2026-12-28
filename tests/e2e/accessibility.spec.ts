import AxeBuilder from '@axe-core/playwright';
import { expect, test } from './fixtures.ts';

const pages = [
  '/',
  '/curriculum',
  '/lessons/welcome',
  '/lessons/terminal-basics?step=3',
  '/lessons/first-program?step=5',
  '/assessments/getting-started-assessment',
  '/results',
  '/reference',
  '/reference/glossary',
  '/settings',
];

for (const theme of ['light', 'dark'] as const) {
  for (const path of pages) {
    test(`${path} has no serious accessibility violations (${theme})`, async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('academy-theme', t), theme);
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      // Scan the loaded page, not the loading shell that renders the h1 first.
      await expect(page.getByText(/^Loading.*…$/)).toHaveCount(0);
      if (theme === 'dark') await expect(page.locator('html')).toHaveClass(/\bdark\b/);
      else await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
      const results = await new AxeBuilder({ page }).exclude('.monaco-editor').analyze();
      const serious = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      );
      expect(
        serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
      ).toEqual([]);
    });
  }
}

test('keyboard users can skip to the main content', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});
