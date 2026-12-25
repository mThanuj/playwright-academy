/** Names of diagram components the academy UI can render. Validator and UI both use this list. */
export const DIAGRAM_NAMES = ['folder-tree'] as const;
/** Names of interactive widgets the academy UI can render. */
export const WIDGET_NAMES = ['terminal-sim'] as const;
export type DiagramName = (typeof DIAGRAM_NAMES)[number];
export type WidgetName = (typeof WIDGET_NAMES)[number];
