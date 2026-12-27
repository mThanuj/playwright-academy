import { loadDefaultCurriculum } from '@academy/curriculum';
import type { Locator, Page } from '@playwright/test';
import { expect } from './fixtures.ts';

export const curriculum = loadDefaultCurriculum();
const plain = (md: string) => md.replace(/`/g, '').replace(/\*\*/g, '');

/** Answers every question fieldset inside `scope` correctly, using the private answer keys. */
export async function answerCorrectly(scope: Locator) {
  const fieldsets = scope.locator('fieldset[data-question-id]');
  // `all()` does not wait, and the questions arrive from the API after the step opens.
  await expect(fieldsets.first()).toBeVisible();
  for (const fs of await fieldsets.all()) {
    const id = (await fs.getAttribute('data-question-id'))!;
    const v = Number(await fs.getAttribute('data-variant-index'));
    const q = curriculum.questionById.get(id)!;
    const key = curriculum.keyByQuestionId.get(id)!.variants[v]!;
    if (q.kind === 'single' || q.kind === 'multi') {
      for (const optionId of key.correct) {
        const text = q.variants[v]!.options!.find((o) => o.id === optionId)!.text;
        await fs.getByLabel(plain(text), { exact: true }).check();
      }
    } else if (q.kind === 'fill-in') {
      await fs.getByRole('textbox', { name: 'Your answer' }).fill(key.correct[0]!);
    } else {
      await fs.getByRole('textbox', { name: /What will be printed/ }).fill(key.correct[0]!);
    }
  }
}

export async function goToStep(page: Page, name: RegExp) {
  await page
    .getByRole('navigation', { name: 'Lesson steps' })
    .getByRole('button', { name })
    .first()
    .click();
}

/** Replaces the code in a Monaco editor found by its accessible name. */
export async function setCode(page: Page, editorName: string, code: string) {
  const editor = page.getByRole('textbox', { name: editorName });
  await expect(editor).toBeAttached();
  await editor.focus();
  // Not ControlOrMeta: the Desktop Chrome profile reports a non-Mac browser, so Monaco binds select-all to Control on every host.
  await page.keyboard.press('Control+A');
  await page.keyboard.press('Delete');
  await page.keyboard.insertText(code);
}
