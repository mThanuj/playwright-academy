import { useId, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { ApiError, api } from '../api/client.ts';
import { useApi } from '../api/useApi.ts';
import { PageHeader } from '../components/PageHeader.tsx';
import { ErrorState, LoadingState } from '../components/States.tsx';
import { useTheme, type ThemePreference } from '../theme/theme.ts';

const THEMES: { value: ThemePreference; label: string }[] = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Match my computer' },
];

const inputClass =
  'block w-full max-w-sm rounded-md border border-line bg-surface px-3 py-2 text-ink';
const primaryButton =
  'rounded-md bg-accent px-4 py-2 font-medium text-on-accent hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-60';

function Section(props: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="mb-6 rounded-lg border border-line bg-raised p-5">
      <h2 id={id} className="mb-3 text-lg font-semibold tracking-tight text-ink">
        {props.title}
      </h2>
      {props.children}
    </section>
  );
}

function NameForm() {
  const { data, error, loading, reload, setData } = useApi(() => api.learner(), []);
  const [draft, setDraft] = useState<string | undefined>(undefined);
  const name = draft ?? data?.name ?? '';
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<ApiError | undefined>();
  const [saving, setSaving] = useState(false);
  const inputId = useId();

  if (loading && !data) return <LoadingState />;
  if (error) return <ErrorState error={error} onRetry={reload} />;

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaved(false);
    setSaveError(undefined);
    setSaving(true);
    try {
      const updated = await api.updateLearner(name.trim());
      setData(updated);
      setDraft(undefined);
      setSaved(true);
    } catch (err) {
      setSaveError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', String(err)));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">
        Your name
      </label>
      <input
        id={inputId}
        value={name}
        maxLength={60}
        autoComplete="given-name"
        onChange={(e) => {
          setDraft(e.target.value);
          setSaved(false);
        }}
        className={inputClass}
      />
      <div className="mt-3 flex items-center gap-4">
        <button type="submit" disabled={saving || name.trim() === ''} className={primaryButton}>
          Save
        </button>
        <p role="status" className="text-sm text-success">
          {saved ? 'Saved.' : ''}
        </p>
      </div>
      {saveError ? (
        <div className="mt-3">
          <ErrorState error={saveError} />
        </div>
      ) : null}
    </form>
  );
}

function ThemeChoice() {
  const { preference, setPreference } = useTheme();
  return (
    <fieldset>
      <legend className="sr-only-text">Theme</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        {THEMES.map((t) => (
          <label key={t.value} className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="theme"
              value={t.value}
              checked={preference === t.value}
              onChange={() => setPreference(t.value)}
              className="h-4 w-4 accent-[var(--accent)]"
            />
            {t.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function ResetProgress() {
  const [confirmText, setConfirmText] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | undefined>();
  const inputId = useId();

  const onReset = async () => {
    setError(undefined);
    setBusy(true);
    try {
      await api.resetLearner();
      setDone(true);
      setConfirmText('');
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'UNKNOWN', String(err)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="mb-3 max-w-[72ch]">
        This deletes all of your progress and attempts: lesson progress, exercise attempts, hints
        you revealed, and assessment results. Your name and the lesson content stay. This can&apos;t
        be undone.
      </p>
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">
        Type RESET to confirm
      </label>
      <input
        id={inputId}
        value={confirmText}
        autoComplete="off"
        onChange={(e) => setConfirmText(e.target.value)}
        className={inputClass}
      />
      <div className="mt-3">
        <button
          type="button"
          disabled={confirmText !== 'RESET' || busy}
          onClick={onReset}
          className="rounded-md bg-danger px-4 py-2 font-medium text-surface hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Reset progress
        </button>
      </div>
      <div role="status" className="mt-3">
        {done ? (
          <p>
            Your progress was reset.{' '}
            <Link
              to="/"
              className="font-medium text-accent underline underline-offset-4 hover:text-accent-strong"
            >
              Go to the Dashboard
            </Link>
          </p>
        ) : null}
      </div>
      {error ? <ErrorState error={error} /> : null}
    </>
  );
}

export function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Personalise the academy. Everything stays on your computer."
      />
      <Section title="Your name">
        <NameForm />
      </Section>
      <Section title="Theme">
        <ThemeChoice />
      </Section>
      <Section title="Reset progress">
        <ResetProgress />
      </Section>
    </>
  );
}
