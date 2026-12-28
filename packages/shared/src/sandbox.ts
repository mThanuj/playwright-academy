import { z } from 'zod';

export const SandboxOutcomeKindSchema = z.enum([
  'ok',
  'runtime-error',
  'syntax-error',
  'timeout',
  'memory-limit',
  'output-limit',
  'internal-error',
]);
export type SandboxOutcomeKind = z.infer<typeof SandboxOutcomeKindSchema>;

export const SandboxLogSchema = z.object({
  stream: z.enum(['stdout', 'stderr']),
  text: z.string(),
});
export type SandboxLog = z.infer<typeof SandboxLogSchema>;

export const SandboxErrorInfoSchema = z.object({
  name: z.string(),
  message: z.string(),
  line: z.number().int().positive().optional(),
  column: z.number().int().positive().optional(),
});
export type SandboxErrorInfo = z.infer<typeof SandboxErrorInfoSchema>;

export const SandboxOutcomeSchema = z.object({
  kind: SandboxOutcomeKindSchema,
  logs: z.array(SandboxLogSchema),
  error: SandboxErrorInfoSchema.optional(),
  durationMs: z.number().nonnegative(),
  truncated: z.boolean(),
  internalMessage: z.string().optional(),
});
export type SandboxOutcome = z.infer<typeof SandboxOutcomeSchema>;

export const SandboxLimitsSchema = z.object({
  timeoutMs: z.number().int().min(100).max(10_000),
  memoryMb: z.number().int().min(16).max(512),
  maxOutputBytes: z.number().int().min(1_000).max(1_000_000),
  /** Most console calls kept; the run ends as `output-limit` at the next one. */
  maxLogEntries: z.number().int().min(1).max(1_000_000),
});
export type SandboxLimits = z.infer<typeof SandboxLimitsSchema>;

/** Anything that can execute learner JavaScript. The sandbox implements it; tests fake it. */
export interface CodeRunner {
  run(code: string, limits?: Partial<SandboxLimits>): Promise<SandboxOutcome>;
}
