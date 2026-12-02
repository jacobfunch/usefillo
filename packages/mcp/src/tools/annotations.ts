import type { ToolAnnotations } from "@modelcontextprotocol/sdk/types.js";

/** Pure read: no state change, safe to repeat. */
export const READ_ONLY: ToolAnnotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

/** An idempotent write that can replace existing draft/configuration state. */
export const IDEMPOTENT_WRITE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: true,
  openWorldHint: false,
};

/**
 * Tier B: an idempotent write whose effect is visible OUTSIDE the workspace — a
 * form going live, a third-party destination starting to receive answers, held
 * responses going out, a person's access changing.
 */
export const OUTWARD_WRITE: ToolAnnotations = {
  ...IDEMPOTENT_WRITE,
  openWorldHint: true,
};

/**
 * Tier A: a non-idempotent create — each call provisions a fresh workspace or
 * project, or mints a credential that did not exist and is returned exactly
 * once. Not destructive (nothing is replaced) and not idempotent (calling it
 * again makes another one).
 */
export const CREATE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: false,
  idempotentHint: false,
  openWorldHint: false,
};

/**
 * Tier C: an irreversible removal or revocation. Not idempotent — the second
 * call answers "not found" rather than repeating the first one's effect — and
 * `openWorldHint` stays false because what it destroys is workspace state, even
 * when the credential it kills was used elsewhere.
 */
export const DESTRUCTIVE: ToolAnnotations = {
  readOnlyHint: false,
  destructiveHint: true,
  idempotentHint: false,
  openWorldHint: false,
};
