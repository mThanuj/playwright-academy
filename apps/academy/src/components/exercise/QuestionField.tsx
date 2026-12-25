import type { PublicQuestion } from '@academy/shared';
import { useId, type ReactNode } from 'react';
import ReactMarkdown from 'react-markdown';
import { Markdown } from '../Markdown.tsx';

/** Option text may contain `code`, *emphasis* or **strong**; nothing else is rendered. */
function InlineMarkdown(props: { children: string }) {
  return (
    <span className="[&_code]:rounded [&_code]:border [&_code]:border-line [&_code]:bg-sunken [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em]">
      <ReactMarkdown
        allowedElements={['p', 'code', 'em', 'strong']}
        unwrapDisallowed
        components={{ p: ({ children }: { children?: ReactNode }) => <>{children}</> }}
      >
        {props.children}
      </ReactMarkdown>
    </span>
  );
}

const choiceClass =
  'flex cursor-pointer items-start gap-3 rounded-md border border-line bg-raised px-3 py-2 hover:bg-sunken has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:disabled]:cursor-default';

export function QuestionField(props: {
  question: PublicQuestion;
  value: string[];
  onChange: (v: string[]) => void;
  disabled?: boolean;
  /** 1-based position shown in the legend ("Question 2"). */
  number?: number;
}) {
  const { question, value, disabled } = props;
  const uid = useId();
  const inputId = `${uid}-input`;
  const groupName = `${uid}-${question.id}`;
  const text = value[0] ?? '';

  return (
    <fieldset
      data-question-id={question.id}
      data-variant-index={question.variantIndex}
      disabled={disabled}
      className="min-w-0 rounded-lg border border-line bg-raised p-4"
    >
      <legend className="mb-2 w-full px-1">
        {props.number !== undefined ? (
          <span className="note font-semibold">Question {props.number}</span>
        ) : null}
        <div className="font-medium text-ink">
          <Markdown>{question.prompt}</Markdown>
        </div>
      </legend>

      {question.code ? (
        <pre
          tabIndex={0}
          className="mb-3 overflow-x-auto rounded-md border border-line bg-sunken p-3 font-mono text-sm"
        >
          <code>{question.code}</code>
        </pre>
      ) : null}

      {question.kind === 'single' ? (
        <div className="space-y-2">
          {(question.options ?? []).map((o) => (
            <label key={o.id} className={choiceClass}>
              <input
                type="radio"
                name={groupName}
                value={o.id}
                checked={value[0] === o.id}
                onChange={() => props.onChange([o.id])}
                className="mt-1.5 accent-accent"
              />
              <InlineMarkdown>{o.text}</InlineMarkdown>
            </label>
          ))}
        </div>
      ) : null}

      {question.kind === 'multi' ? (
        <>
          <p className="note mb-2">Choose all that apply.</p>
          <div className="space-y-2">
            {(question.options ?? []).map((o) => (
              <label key={o.id} className={choiceClass}>
                <input
                  type="checkbox"
                  value={o.id}
                  checked={value.includes(o.id)}
                  onChange={(e) =>
                    props.onChange(
                      e.target.checked ? [...value, o.id] : value.filter((v) => v !== o.id),
                    )
                  }
                  className="mt-1.5 accent-accent"
                />
                <InlineMarkdown>{o.text}</InlineMarkdown>
              </label>
            ))}
          </div>
        </>
      ) : null}

      {question.kind === 'fill-in' ? (
        <div>
          <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">
            Your answer
          </label>
          <input
            id={inputId}
            type="text"
            value={text}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => props.onChange([e.target.value])}
            className="w-full max-w-md rounded-md border border-line bg-surface px-3 py-2 font-mono text-ink"
          />
        </div>
      ) : null}

      {question.kind === 'predict-output' ? (
        <div>
          <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-ink">
            What will be printed? Put each line on its own line.
          </label>
          <textarea
            id={inputId}
            value={text}
            rows={4}
            spellCheck={false}
            onChange={(e) => props.onChange([e.target.value])}
            className="w-full max-w-xl rounded-md border border-line bg-surface px-3 py-2 font-mono text-sm text-ink"
          />
        </div>
      ) : null}
    </fieldset>
  );
}
