import { z } from 'zod';

export const IdSchema = z
  .string()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    'IDs must be lowercase kebab-case, for example "js-first-program-01".',
  );
export type Id = z.infer<typeof IdSchema>;
