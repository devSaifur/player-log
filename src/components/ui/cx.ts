/**
 * Tiny zero-dependency class name joiner for composing `.ui-*` component
 * classes with optional caller Tailwind overrides.
 */
export function cx(
  ...parts: Array<string | false | null | undefined>
): string {
  let out = '';
  for (const part of parts) {
    if (!part) continue;
    out = out ? `${out} ${part}` : part;
  }
  return out;
}
