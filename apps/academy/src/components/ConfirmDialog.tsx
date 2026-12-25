import { useEffect, useId, useRef, type ReactNode } from 'react';
import { secondaryButton, primaryButton } from './buttons.ts';

/**
 * A modal confirmation. Mount it only while it should be visible: it opens with `showModal()`
 * (which traps focus and makes the rest of the page inert) and the first button, the safe
 * choice, receives focus.
 */
export function ConfirmDialog(props: {
  title: string;
  children: ReactNode;
  cancelLabel: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (dialog?.open) dialog.close();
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
