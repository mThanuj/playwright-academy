import { useEffect, useId, useRef, type ReactNode } from 'react';
import { secondaryButton, primaryButton } from './buttons.ts';

/** The parts of an element that decide whether focus can go back to it. */
interface FocusCandidate {
  isConnected: boolean;
  matches(selectors: string): boolean;
}

/**
 * The first candidate that can take focus again: still in the page, not disabled, and not the
 * page body. Exported for unit tests.
 */
export function focusTarget<T extends FocusCandidate>(
  candidates: readonly (T | null | undefined)[],
): T | undefined {
  return candidates.find(
    (c): c is T => !!c && c.isConnected && !c.matches(':disabled') && !c.matches('body'),
  );
}

/**
 * A modal confirmation. Mount it only while it should be visible: it opens with `showModal()`
 * (which traps focus and makes the rest of the page inert) and the first button, the safe
 * choice, receives focus. When it closes, focus goes back to the control that opened it, or to
 * `fallbackFocus` if that control is gone or disabled.
 */
export function ConfirmDialog(props: {
  title: string;
  children: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
  /** Where focus goes on close when the opener can no longer take it. */
  fallbackFocus?: () => HTMLElement | null | undefined;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const fallback = useRef(props.fallbackFocus);
  useEffect(() => {
    fallback.current = props.fallbackFocus;
  });
  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
      // React removes the dialog before this cleanup runs, so the browser cannot restore focus
      // itself. This runs after the page has updated, so a fallback rendered by the same update
      // already exists.
      focusTarget([opener, fallback.current?.()])?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        props.onCancel();
      }}
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-line bg-raised p-6 text-ink backdrop:bg-black/50"
    >
      <h2 id={titleId} className="text-xl font-semibold tracking-tight">
        {props.title}
      </h2>
      <div className="mt-3 space-y-2">{props.children}</div>
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" className={secondaryButton} onClick={props.onCancel}>
          {props.cancelLabel}
        </button>
        <button type="button" className={primaryButton} onClick={props.onConfirm}>
          {props.confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
