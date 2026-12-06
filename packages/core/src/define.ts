import { type ChallengeConfig, type FilloClient, isFilloError } from "./client.js";
import type { FormBranding, FormPage, FormSchema, FormTheme } from "./types.js";

/** Result of syncing a code-defined form: its canonical id, slug, and branding. */
export interface SyncedForm {
  canonical?: boolean;
  definitionRevision?: string;
  formId: string;
  slug: string;
  /** Absolute Fillo dashboard URL for reviewing and publishing this form. */
  manageUrl?: string;
  branding?: FormBranding;
  /** Human-verification challenge to render before submit, when the LIVE form
   *  requires one (staged changes don't gate until published). Absent = no
   *  challenge. Carries only the PUBLIC site key. */
  challenge?: ChallengeConfig;
  /** Lifecycle on newer servers: a draft can't accept public responses yet. */
  status?: "draft" | "published";
  /** Changes were staged as a draft for a human to publish. */
  staged?: boolean;
  /** Whether a submission would be accepted right now. Absent on older
   *  servers — renderers must then keep the status-based behavior. */
  accepting?: boolean;
  /**
   * Companion to `accepting` — present only when it is false. `draft`: not
   * published yet; `expired`/`capped`: the unclaimed preview workspace hit its
   * time window or response cap; `storage_required`: the form needs a
   * connected storage destination before it can go live; `storage_full`:
   * Fillo's temporary upload allowance is exhausted.
   */
  acceptingReason?: "draft" | "expired" | "capped" | "storage_required" | "storage_full";
  /** Whether new file uploads can start right now. Independent from response
   * acceptance; absent on older servers means available. */
  uploadsAvailable?: boolean;
  /** Server-owned per-file ceiling for the active storage lane. Renderers use
   * the lower of this and the field's configured maxFileSizeMb. */
  uploadFileSizeLimitMb?: number;
  /** Server-authoritative live snapshot when local code is not live yet. */
  resolvedSchema?: FormSchema;
  resolvedTheme?: FormTheme | null;
  /** Non-fatal integration problem; resolvedSchema remains safe to render. */
  syncError?: { code: string; message: string };
  warning?: string;
  /**
   * Machine-readable owner advisory for `warning`. Hard unavailability uses
   * `"storage_required"`; advisory thresholds use distinct codes. Use
   * `uploadsAvailable`, not this field, to decide whether an upload may start.
   */
  warningCode?: string;
  /** Absolute dashboard URL where a human connects a storage destination.
   *  Present whenever `warningCode` is. */
  warningUrl?: string;
}

export interface CodeForm {
  /** Stable handle, unique in the workspace. */
  id: string;
  schema: FormSchema;
  theme?: FormTheme;
  readonly __filloCodeForm: true;
}

export function defineForm(def: {
  id: string;
  title?: string;
  description?: string;
  pages: FormPage[];
  settings?: FormSchema["settings"];
  theme?: FormTheme;
}): CodeForm {
  return {
    id: def.id,
    theme: def.theme,
    schema: {
      version: 1,
      title: def.title ?? "",
      description: def.description,
      pages: def.pages,
      settings: def.settings ?? {},
    },
    __filloCodeForm: true,
  };
}

export function isCodeForm(form: unknown): form is CodeForm {
  return typeof form === "object" && form !== null && "__filloCodeForm" in form;
}

const pendingSyncs = new Map<string, Promise<SyncedForm>>();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Whether a sync failure can plausibly succeed without changing integration
 * configuration. Unknown/transport failures stay retryable; ordinary 4xx
 * responses are definitive configuration or lifecycle failures.
 */
function isRetryableSyncError(error: unknown): boolean {
  if (!isFilloError(error)) return true;
  const status = error.status ?? 0;
  return status === 0 || status === 408 || status === 429 || status >= 500;
}

/**
 * Retry transient sync failures (rate limit, server hiccup, network) with
 * jittered backoff, honoring the server's Retry-After. A rate-limited
 * mount-time sync used to leave the form without a submission target — and
 * the respondent's answers were dropped at submit.
 */
async function syncWithRetry(client: FilloClient, form: CodeForm): Promise<SyncedForm> {
  let delay = 800;
  for (let attempt = 0; ; attempt++) {
    try {
      return await client.syncForm(form.id, form.schema, form.theme ?? null);
    } catch (err) {
      if (!isRetryableSyncError(err) || attempt >= 2) throw err;
      const hinted = isFilloError(err) ? err.retryAfterSec : undefined;
      await sleep(Math.min(hinted ? hinted * 1000 : delay * (1 + Math.random() * 0.5), 15_000));
      delay *= 2;
    }
  }
}

/** Stable djb2 hash of a string — used to key code-form sync by content. */
export function contentHash(input: string): string {
  let h = 5381;
  for (let i = 0; i < input.length; i++) h = ((h << 5) + h + input.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

/**
 * Compare normalized schema JSON while ignoring object-key order (Postgres
 * jsonb and custom API proxies may reorder keys). Array order remains part of
 * the form definition because it controls pages, blocks, and options.
 */
export function formSchemasEqual(left: FormSchema, right: FormSchema): boolean {
  const canonicalize = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (value && typeof value === "object") {
      const record = value as Record<string, unknown>;
      return Object.fromEntries(
        Object.keys(record)
          .sort()
          .map((key) => [key, canonicalize(record[key])]),
      );
    }
    return value;
  };
  return JSON.stringify(canonicalize(left)) === JSON.stringify(canonicalize(right));
}

export function syncCodeForm(
  client: FilloClient,
  form: CodeForm,
  opts?: { bypassCache?: boolean },
): Promise<SyncedForm> {
  const key = JSON.stringify([client.baseUrl, client.key, form.id, form.schema, form.theme]);
  const pending = pendingSyncs.get(key);
  if (pending && !opts?.bypassCache) return pending;
  const request = syncWithRetry(client, form).finally(() => {
    if (pendingSyncs.get(key) === request) pendingSyncs.delete(key);
  });
  pendingSyncs.set(key, request);
  return request;
}
