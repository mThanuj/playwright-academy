import { answerCorrectly, goToStep, setCode } from './helpers.ts';
import { expect, test } from './fixtures.ts';

test('a new learner completes a lesson, fails then passes an exercise with a hint, and keeps progress after a restart', async ({
  page,
  academy,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome to Playwright Academy' }),
  ).toBeVisible();
  await page.getByRole('link', { name: /^Continue: Welcome/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Welcome');

  await goToStep(page, /Guided practice/);
  const quiz = page.getByRole('region', { name: /Exercise:/ }).first();
  await answerCorrectly(quiz);
  await quiz.getByRole('button', { name: 'Check answers' }).click();
  await expect(quiz.getByRole('heading', { name: /^Passed: 100%/ })).toBeVisible();

  await goToStep(page, /Apply/);
  await page.getByRole('button', { name: 'Mark lesson complete' }).click();
  await expect(page.getByText('Lesson complete', { exact: true })).toBeVisible();

  await page.goto('/lessons/first-program');
  await goToStep(page, /Guided practice: Your first program/);
  const exercise = page.getByRole('region', { name: 'Exercise: Say hello' });
  await setCode(page, 'Code for Say hello', 'console.log("hello, playwright!");');
  await exercise.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(exercise.getByRole('heading', { name: /^Not yet: 0%/ })).toBeVisible();
  await expect(exercise.getByText(/Check capital letters/)).toBeVisible();
  // The feedback is written with `code spans`: they show as code, with no backticks left over.
  const results = exercise.getByRole('region', { name: 'Results' });
  await expect(results.locator('code')).toHaveText(['Hello, Playwright!', 'hello, playwright!']);
  await expect(results).not.toContainText('`');
  await exercise.getByRole('button', { name: 'Show hint 1 of 3' }).click();
  await expect(exercise.getByText('Hint 1', { exact: true })).toBeVisible();
  // Focus moves onto the new hint, so a keyboard user keeps their place and a screen reader reads it.
  await expect(exercise.getByRole('listitem').filter({ hasText: 'Hint 1' })).toBeFocused();
  await setCode(page, 'Code for Say hello', 'console.log("Hello, Playwright!");');
  await exercise.getByRole('button', { name: 'Submit', exact: true }).click();
  await expect(exercise.getByRole('heading', { name: /^Passed: 100%/ })).toBeVisible();

  await academy.restart();

  await page.goto('/');
  await expect(page.getByText(/1 of 5 lessons/)).toBeVisible();
  const recent = page.getByRole('region', { name: 'Recent submissions' });
  await expect(recent.getByRole('row')).toHaveCount(4); // header + quiz + 2 code submissions
  await page.goto('/lessons/first-program');
  await goToStep(page, /Guided practice: Your first program/);
  await expect(
    page
      .getByRole('region', { name: 'Exercise: Say hello' })
      .getByText(/^\W*Passed$/)
      .first(),
  ).toBeVisible();
  await page.goto('/curriculum');
  await expect(
    page.getByRole('listitem').filter({ hasText: 'Welcome' }).getByText('Completed'),
  ).toBeVisible();
});
