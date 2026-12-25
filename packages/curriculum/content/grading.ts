import type { GradingSource } from '../src/schema.ts';

/** PRIVATE: graders and answer keys. Never send this to the browser. */
export const grading: GradingSource = { graders: [], questionKeys: [] };
