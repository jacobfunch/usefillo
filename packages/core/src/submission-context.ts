export type SubmissionContext = Record<string, string | number | boolean | null>;

export const MAX_SUBMISSION_CONTEXT_KEYS = 20;
export const MAX_SUBMISSION_CONTEXT_BYTES = 8 * 1024;

export function parseSubmissionContext(
  input: unknown,
): { ok: true; context: SubmissionContext | undefined } | { ok: false; error: string } {
  if (input === undefined) return { ok: true, context: undefined };
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Context must be an object." };
  }
  const entries = Object.entries(input).filter(([, value]) => value !== undefined);
  if (entries.length > MAX_SUBMISSION_CONTEXT_KEYS) {
    return { ok: false, error: `Context accepts at most ${MAX_SUBMISSION_CONTEXT_KEYS} keys.` };
  }
  const context: SubmissionContext = {};
  for (const [key, value] of entries) {
    if (!/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/.test(key) || key === "constructor" || key === "prototype") {
      return { ok: false, error: "Invalid context key. Use up to 64 letters, digits, dots, underscores or hyphens, starting with a letter." };
    }
    if (
      value !== null &&
      typeof value !== "boolean" &&
      !(typeof value === "number" && Number.isFinite(value)) &&
      !(typeof value === "string" && value.length <= 2048)
    ) {
      return { ok: false, error: "Context values must be short text, finite numbers, booleans, or null." };
    }
    context[key] = value as string | number | boolean | null;
  }
  if (new TextEncoder().encode(JSON.stringify(context)).length > MAX_SUBMISSION_CONTEXT_BYTES) {
    return { ok: false, error: "Context must fit within 8 KB." };
  }
  return { ok: true, context: entries.length ? context : undefined };
}
