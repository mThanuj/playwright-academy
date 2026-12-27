import { answerCorrectly, setCode } from './helpers.ts';
import { expect, test } from './fixtures.ts';

test('passes the module assessment, then retakes and fails it, with history kept', async ({
  page,
  academy,
}) => {
  await page.goto('/assessments/getting-started-assessment');
  await page.getByRole('button', { name: 'Start assessment' }).click();
  await answerCorrectly(page.getByRole('main'));
  await setCode(
    page,
    'Code for Print a setup checklist',
    'console.log("Checklist:");\nconsole.log("- Node.js installed");\nconsole.log("- First program written");',
  );
  await page.getByRole('button', { name: 'Submit assessment' }).click();
  await expect(page.getByRole('heading', { name: /^Passed: 100%/ })).toBeVisible();

  // The new attempt has no answers, so submitting it asks about the unanswered items first.
  await page.getByRole('button', { name: 'Retake assessment' }).click();
  await page.getByRole('button', { name: 'Submit assessment' }).click();
  const confirm = page.getByRole('dialog', { name: 'Submit with unanswered items?' });
  await expect(confirm).toBeVisible();
  await confirm.getByRole('button', { name: 'Submit anyway' }).click();
  await expect(page.getByRole('heading', { name: /^Not yet passed/ })).toBeVisible();
  await expect(page.getByText('Not correct').first()).toBeVisible();

  // The attempt history is stored in the database, so it must survive a server restart.
  await academy.restart();
  await page.goto('/results');
  await expect(
    page.getByRole('region', { name: 'Assessment attempts' }).getByRole('row'),
  ).toHaveCount(3);
});
