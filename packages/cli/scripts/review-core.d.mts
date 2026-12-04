/** The browser script for a TypeScript module with no import: one global with each export. */
export function browserCopy(
  source: string,
  global: string,
  from: string,
  by: string,
  options?: { compact?: boolean },
): string
/** The browser script for the TypeScript source of `src/design-review/core.ts`. */
export function coreJs(source: string): string
export const SOURCE: string
export const TARGET: string
