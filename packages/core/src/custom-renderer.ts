import { FilloError } from "./client.js";
import { allFields } from "./logic.js";
import type { FormSchema } from "./types.js";

export function requiredCustomRendererError(
  form: FormSchema,
  customComponents: Record<string, unknown> | undefined,
  fallback?: unknown,
): FilloError | null {
  if (fallback) return null;
  for (const field of allFields(form)) {
    if (field.kind !== "custom" || !field.required) continue;
    if (customComponents && Object.hasOwn(customComponents, field.component) && customComponents[field.component]) continue;
    return new FilloError(
      `Required field "${field.id}" needs the "${field.component}" custom renderer. Register it in customComponents.`,
      422,
      undefined,
      "custom_renderer_missing",
    );
  }
  return null;
}
