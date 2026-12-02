import {
  isField,
  type Block,
  type FieldValue,
  type FormPage,
  type FormSchema,
  type GroupInstanceValue,
  type ResponseData,
} from "./types.js";
import {
  isTerminalPage,
  reachablePageSequence,
  responseScopeValue,
  visibleGroupChildren,
  visiblePageBlocks,
} from "./logic.js";
import { computeCalculated } from "./calc.js";
import { applyDateDefaults, prefillFromParams } from "./prefill.js";
import { validateFieldResponse, validateResponse } from "./validation.js";
import { normalizeFormSchema } from "./schema-validation.js";
import {
  isFilloError,
  type FilloClient,
  type FilloRespondent,
  type SubmitResult,
} from "./client.js";
import { DEFAULT_RESPONDENT_ERROR_STRINGS, type RespondentErrorStrings } from "./strings.js";
import type { SubmissionContext } from "./submission-context.js";

export type FormStatus = "idle" | "submitting" | "submitted" | "error";

export interface FormControllerOptions {
  form: FormSchema;
  context?: SubmissionContext;
  definitionRevision?: string;
  onDefinitionChanged?: () => Promise<void>;
  /** Target form id — required for client submission and funnel tracking. */
  formId?: string;
  /**
   * Collect responses into a Fillo workspace. Without a client the form is
   * render-only (previews/tests); to also deliver responses to your own
   * backend, use webhooks.
   */
  client?: FilloClient;
  initialData?: ResponseData;
  onSubmitted?: (responseId: string | undefined, data: ResponseData) => void;
  onChange?: (data: ResponseData) => void;
  /** Honeypot value, supplied by your renderer; must be empty for a human. */
  getHoneypot?: () => string;
  /**
   * @internal Let preview page navigation move forward without validating the
   * current page. Submission still validates every answerable field; a
   * transportless preview ignores required file-upload fields because its
   * disabled picker cannot possibly satisfy them. Renderers must not use this
   * option to change visitor-facing behavior such as branding.
   */
  skipValidation?: boolean;
  /**
   * Enable explicit page skipping in a transportless preview. Requires
   * skipValidation and no client, formId, or resolver. Native next() still
   * validates; skipPreviewPage() alone bypasses validation and page routing.
   */
  previewNavigation?: boolean;
  /**
   * Embedding surface, recorded per response for measurement. "headless" = a
   * bare engine with no Fillo-rendered layout (createFormController /
   * <FilloProvider>); the framed renderers (<FilloForm>, renderForm) pass
   * "default" explicitly. Defaults to "headless" — a bare createFormController
   * is itself headless.
   */
  surface?: "default" | "headless";
  /**
   * Resolve/verify the submission target immediately before submit. Code-form
   * renderers use this to recover a missing target and to detect a live schema
   * change after a cached mount. Answers are held (never dropped) while it
   * runs; failure sets `submitError` and the respondent can retry.
   */
  resolveFormId?: () => Promise<string>;
  /**
   * Surface the REAL {@link resolveFormId} failure (message + machine code)
   * in `submitError` instead of the respondent-safe "This form is
   * unavailable." fallback. Dev chrome only: renderers set it from the same
   * gate as their other developer surfaces (preview prop / dev environment),
   * so production visitors never see integration details such as keys,
   * origins, or deployment commands.
   */
  verboseResolutionErrors?: boolean;
  /** Safe respondent-facing fallbacks used when an API or transport error is
   * intentionally hidden. Renderers pass their resolved `strings` overrides so
   * this boundary never replaces localized copy with the English defaults. */
  respondentErrorStrings?: Partial<RespondentErrorStrings>;
  /**
   * Host-app account context (identify()): who is filling this form, by your
   * own user id. Sent with the submission and recorded as an unverified
   * claim — it changes what the dashboard/webhooks can tell you, never what
   * the respondent can do.
   */
  respondent?: FilloRespondent;
  /**
   * True when the form requires a human-verification challenge (Turnstile).
   * When set, submit refuses to send until a token is available and always
   * attaches the token from {@link getChallengeToken}. The server is the real
   * gate — this only avoids firing a submit the server would reject.
   */
  challengeRequired?: boolean;
  /**
   * Read the current challenge token (from the rendered widget) at submit time.
   * Returns undefined until the challenge is solved. Read lazily so an expired
   * token that was refreshed just before submit is picked up fresh.
   */
  getChallengeToken?: () => string | undefined;
  /**
   * The server rejected the submission's challenge (stale/replayed/invalid
   * token). The renderer resets the widget so the human can solve a fresh one.
   */
  onChallengeFailed?: () => void;
}

export interface FormControllerState {
  data: ResponseData;
  errors: Record<string, string>;
  status: FormStatus;
  pageIndex: number;
  pageCount: number;
  /** The current page (after clamping). */
  page: FormPage;
  /** Blocks visible on the current page, after conditional logic. */
  blocks: Block[];
  isFirstPage: boolean;
  isLastPage: boolean;
  /** True while any file field is uploading. */
  uploading: boolean;
  /** Human-readable message for the last failed submit; cleared on edit/retry. */
  submitError?: string;
  definitionReviewRequired?: boolean;
  /**
   * True when `status` is "submitted" because the once-per-visitor gate
   * restored a previous visit's response, not because a submit happened in
   * this controller instance. Renderers use it to skip one-time "just
   * submitted" reactions (moving focus to the success screen, redirecting) —
   * otherwise every remount of an already-answered form replays them.
   */
  restoredSubmission: boolean;
  /**
   * True when a saved-progress draft (settings.saveProgress) was restored
   * into this fill — answers and/or page position came from a previous
   * visit. Renderers use it to show a "continuing where you left off"
   * notice with a Start over action (resetDraft).
   */
  resumedDraft: boolean;
  /**
   * True when an update-in-place limit prefilled the VERIFIED respondent's own
   * previous answers — submitting updates that response in place. Renderers
   * show an "updating your earlier response" notice.
   */
  editingPrevious: boolean;
  /**
   * True when the last submit was accepted as an already-recorded response
   * rather than a new one (the server returns this only for a VERIFIED
   * identify() repeat on a keep-mode form). Renderers show an "already
   * answered" message on the success screen instead of implying a fresh
   * submission — otherwise a repeat visitor's new answers look saved when the
   * server kept the original.
   */
  duplicateSubmission: boolean;
  /**
   * True when the last submit UPDATED the person's existing response in place
   * (responseLimit onRepeat "update"), rather than creating a new one.
   */
  updatedSubmission: boolean;
  /**
   * True when a resume link (#fillo-draft=…) could not be adopted because it
   * was expired, already used, or not this browser's — so no progress was
   * restored. Renderers surface a "that link expired — start again" notice
   * instead of showing a silently blank form.
   */
  resumeLinkFailed: boolean;
}

function browserAttribution():
  | { pageUri?: string; pageName?: string; hubspotutk?: string }
  | undefined {
  if (typeof document === "undefined" || typeof window === "undefined") return undefined;
  try {
    const page = new URL(window.location.href);
    page.hash = "";
    const hubspotutk = document.cookie
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith("hubspotutk="))
      ?.slice("hubspotutk=".length);
    const attribution = {
      pageUri: page.href.slice(0, 2_048),
      pageName: document.title.trim().slice(0, 200) || undefined,
      hubspotutk: hubspotutk && /^[a-f0-9]{32}$/i.test(hubspotutk) ? hubspotutk : undefined,
    };
    return Object.values(attribution).some(Boolean) ? attribution : undefined;
  } catch {
    return undefined;
  }
}

export interface FormController {
  /** Stable snapshot — same reference until something changes (safe for useSyncExternalStore). */
  getState(): FormControllerState;
  /** Subscribe to state changes; returns an unsubscribe function. */
  subscribe(listener: () => void): () => void;
  setValue(fieldId: string, value: FieldValue): void;
  /** Mark a file field busy/idle so `state.uploading` reflects it. */
  setUploading(fieldId: string, busy: boolean): void;
  /** Validate the current page, then advance. No-op on the last page or with errors. */
  next(): void;
  /** Browse the next physical page in an explicitly enabled local preview. */
  skipPreviewPage(): void;
  back(): void;
  submit(): Promise<void>;
  /**
   * Late-bind inputs after creation, keeping current answers/page/status:
   * - `form` updates the rendered schema in place (a builder live preview being
   *   edited), recomputing visible blocks and re-notifying.
   * - `formId`/`client` set the submission target (e.g. a code-defined form id
   *   that resolves asynchronously).
   */
  setContext(ctx: {
    form?: FormSchema;
    context?: SubmissionContext;
    definitionRevision?: string;
    formId?: string;
    client?: FilloClient;
    /** Late-bind identify() context — host sessions often resolve after mount. */
    respondent?: FilloRespondent;
    /** Replace localized respondent-safe error copy after a locale change. */
    respondentErrorStrings?: Partial<RespondentErrorStrings>;
  }): void;
  /**
   * Persist any unsaved draft progress right now (settings.saveProgress
   * forms). Renderers call this on pagehide/visibility-hidden so the last
   * keystrokes survive a tab close; a no-op when there's nothing to save.
   */
  flushDraft(): void;
  /**
   * Discard the saved draft and reset to a fresh fill: answers back to
   * initialData + URL prefill, first page, errors cleared. The "Start over"
   * action next to the resume notice.
   */
  resetDraft(): void;
  /** Drop all listeners. */
  destroy(): void;
}

const EMPTY_PAGE: FormPage = { id: "empty", blocks: [] };

/**
 * Framework-agnostic form engine: validation, conditional logic, pages, spam
 * signals, and submission as a subscribable store — with no rendering. Drive it
 * from vanilla JS, Vue, Svelte, or any framework and lay the fields out
 * yourself. (In React, `<FilloProvider>` / `useFillo()` wrap this same engine.)
 */
/** One-time console warning when a real embed has no client to submit through. */
let warnedNoClient = false;
let warnedNoFormId = false;
function warnNoFormId() {
  if (warnedNoFormId) return;
  warnedNoFormId = true;
  console.warn(
    "[fillo] This form has a client but no submission target — a bare schema can't sync. " +
      "Wrap it in defineForm({ id, pages }) (or author it with <Fillo.Form id=…>) so it gets " +
      "a project handle, or pass formId for a dashboard-built form: https://fillo.so/docs",
  );
}

function warnNoClient() {
  if (warnedNoClient) return;
  warnedNoClient = true;
  console.warn(
    "[fillo] This form has no `client`, so responses can't be submitted — it's render-only. " +
      "Pass a client (createClient) to collect responses in Fillo, or forward them to your own " +
      "backend with webhooks: https://fillo.so/docs",
  );
}

type StoredSubmission = {
  key: string;
  submittedAt?: string;
  responseId?: string;
};

const memorySubmissionKeys = new Map<string, StoredSubmission>();
// A failed write/removal makes the in-memory value (including absence) newer
// than anything storage can return. Successful operations restore disk reads.
const failedStorageWrites = new Set<string>();

function browserStorage(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function submissionStorageKey(formId: string): string {
  return `fillo:submission:${formId}`;
}

function randomSubmissionKey(): string {
  const crypto = globalThis.crypto;
  if (crypto?.randomUUID) return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (crypto?.getRandomValues) {
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

/** localStorage JSON with an in-memory fallback (disabled/private storage
 * still covers the current page load). Corrupt state reads as absent. */
function readStoredJson<T>(
  memory: Map<string, T>,
  storageKey: string,
  memoryKey: string,
  isValid: (parsed: NonNullable<unknown>) => boolean,
): T | null {
  if (failedStorageWrites.has(storageKey)) return memory.get(memoryKey) ?? null;
  const store = browserStorage();
  if (!store) return memory.get(memoryKey) ?? null;
  let raw: string | null;
  try {
    raw = store.getItem(storageKey);
  } catch {
    return memory.get(memoryKey) ?? null;
  }
  try {
    const parsed = JSON.parse(raw ?? "null") as T | null;
    if (parsed && isValid(parsed)) return parsed;
  } catch {
    // Corrupt state — treated as absent; the next write replaces it.
  }
  return null;
}

function writeStoredJson<T>(
  memory: Map<string, T>,
  storageKey: string,
  memoryKey: string,
  value: T,
): void {
  memory.set(memoryKey, value);
  const store = browserStorage();
  if (!store) {
    failedStorageWrites.add(storageKey);
    return;
  }
  try {
    store.setItem(storageKey, JSON.stringify(value));
    failedStorageWrites.delete(storageKey);
  } catch {
    failedStorageWrites.add(storageKey);
    // Storage disabled/full — the in-memory copy still covers this page load.
  }
}

function readStoredSubmission(formId: string): StoredSubmission | null {
  return readStoredJson(
    memorySubmissionKeys,
    submissionStorageKey(formId),
    formId,
    (p) => typeof (p as Partial<StoredSubmission>).key === "string",
  );
}

function writeStoredSubmission(formId: string, value: StoredSubmission): void {
  writeStoredJson(memorySubmissionKeys, submissionStorageKey(formId), formId, value);
}

function ensureSubmissionKey(formId: string): string {
  const existing = readStoredSubmission(formId);
  if (existing?.key) return existing.key;
  const next = { key: randomSubmissionKey() };
  writeStoredSubmission(formId, next);
  return next.key;
}

function markSubmitted(formId: string, responseId: string | undefined): void {
  const existing = readStoredSubmission(formId);
  writeStoredSubmission(formId, {
    key: existing?.key ?? randomSubmissionKey(),
    submittedAt: new Date().toISOString(),
    responseId,
  });
}

/** The key under which this browser's single-submission record lives. Plain
 *  formId for a whole-form browser limit; formId + the scope field's current
 *  answer when responseLimit.scopeField splits the limit per article/product. */
function visitorSubmissionKeyId(form: FormSchema, formId: string, data: ResponseData): string {
  const scope = responseScopeValue(form.settings, data);
  return scope === null ? formId : `${formId}::${scope}`;
}

function hasSubmittedOnce(
  form: FormSchema,
  formId: string | undefined,
  data: ResponseData,
): boolean {
  if (form.settings.responseLimit?.by !== "browser" || !formId) return false;
  return Boolean(readStoredSubmission(visitorSubmissionKeyId(form, formId, data))?.submittedAt);
}

// ---------- Saved-progress drafts (settings.saveProgress) ----------

/** Local pointer to this browser's server-side draft for a form. */
type StoredDraftRef = { id: string; token: string; respondentId?: string };

const memoryDraftRefs = new Map<string, StoredDraftRef>();
const draftRefVersions = new Map<string, number>();
const discardedDraftRefVersions = new Map<string, number>();

function draftRefVersion(formId: string): number {
  return draftRefVersions.get(formId) ?? 0;
}

function discardedDraftVersion(formId: string, respondentId?: string, draftId?: string): number {
  return Math.max(
    discardedDraftRefVersions.get(JSON.stringify(["person", formId, respondentId ?? null])) ?? 0,
    draftId ? (discardedDraftRefVersions.get(JSON.stringify(["draft", formId, draftId])) ?? 0) : 0,
  );
}

function draftStorageKey(formId: string): string {
  return `fillo:draft:${formId}`;
}

function readDraftRef(formId: string, respondentId?: string): StoredDraftRef | null {
  const stored = readStoredJson(memoryDraftRefs, draftStorageKey(formId), formId, (p) => {
    const ref = p as Partial<StoredDraftRef>;
    return typeof ref.id === "string" && typeof ref.token === "string";
  });
  // Legacy and anonymous bearers retain same-browser resume compatibility.
  return stored?.respondentId && respondentId && stored.respondentId !== respondentId
    ? null
    : stored;
}

function writeDraftRef(formId: string, ref: StoredDraftRef, respondentId?: string): void {
  draftRefVersions.set(formId, draftRefVersion(formId) + 1);
  writeStoredJson(memoryDraftRefs, draftStorageKey(formId), formId, {
    ...ref,
    respondentId: respondentId ?? ref.respondentId,
  });
}

function clearDraftRef(formId: string, discard = false, respondentId?: string): void {
  const ref = discard ? readDraftRef(formId) : null;
  const version = draftRefVersion(formId) + 1;
  draftRefVersions.set(formId, version);
  if (discard) {
    discardedDraftRefVersions.set(
      JSON.stringify(["person", formId, respondentId ?? ref?.respondentId ?? null]),
      version,
    );
    if (ref) discardedDraftRefVersions.set(JSON.stringify(["draft", formId, ref.id]), version);
  }
  memoryDraftRefs.delete(formId);
  const key = draftStorageKey(formId);
  const store = browserStorage();
  if (!store) {
    failedStorageWrites.add(key);
    return;
  }
  try {
    store.removeItem(key);
    failedStorageWrites.delete(key);
  } catch {
    failedStorageWrites.add(key);
  }
}

/** The server says this draft no longer exists or was never ours. */
function isDraftGone(err: unknown): boolean {
  return isFilloError(err) && (err.status === 401 || err.status === 403 || err.status === 404);
}

const DRAFT_DEBOUNCE_MS = 1500;

/**
 * Respondent-facing message for a failed submit. Stable API codes select local
 * Fillo-authored copy; provider/server prose is never reflected. The original
 * thrown FilloError remains available to the host for diagnostics.
 */
function submitFailureMessage(err: unknown, strings: RespondentErrorStrings): string {
  if (isFilloError(err)) {
    const status = err.status ?? 0;
    if (status === 404) return strings.loadFailedNotFound;
    switch (err.code) {
      case "submit_rate_limited":
        return strings.submitRateLimited;
      case "workspace_unavailable":
      case "provision_closed":
        return strings.formClosed;
      case "respondent_unrecognized":
        return strings.respondentUnrecognized;
      case "invalid_file_reference":
        return strings.fileUnavailable;
      case "response_scope_missing":
        return strings.scopeMissing;
    }
    if (status > 0) return strings.submitFailed;
  }
  return strings.loadFailedNetwork;
}

/**
 * Resolving a code-defined form can expose integration instructions (keys,
 * origins, deployment commands). Keep those details on the thrown FilloError
 * for the host while respondents only see a safe fallback. Dev chrome opts
 * into `verbose` (verboseResolutionErrors): a developer's failed test submit
 * then says WHY — the real message plus its machine code — instead of
 * "unavailable". Status-0 failures keep the transport explanation either way,
 * since "Request failed" helps nobody diagnose a blocked request.
 */
function syncResolutionFailureMessage(
  err: unknown,
  verbose: boolean,
  strings: RespondentErrorStrings,
): string {
  if (isFilloError(err)) {
    const status = err.status ?? 0;
    if (verbose && status > 0 && err.message) {
      return err.code ? `${err.message} (${err.code})` : err.message;
    }
    const definitive = status > 0 && status < 500 && status !== 408 && status !== 429;
    if (definitive) return strings.formUnavailable;
    if (status > 0) return strings.submitFailed;
  }
  return submitFailureMessage(err, strings);
}

export function createFormController(options: FormControllerOptions): FormController {
  const { onChange, onSubmitted } = options;
  let respondentErrorStrings: RespondentErrorStrings = {
    ...DEFAULT_RESPONDENT_ERROR_STRINGS,
    ...options.respondentErrorStrings,
  };
  const initial = normalizeFormSchema(options.form);
  if (!initial.ok) throw new Error(`Invalid form schema: ${initial.error}`);
  // Mutable so setContext can late-bind them: the form can change in place (e.g.
  // a builder's live preview being edited), and the id/client can resolve async.
  let form = initial.schema!;
  let formId = options.formId;
  let client = options.client;
  let respondent = options.respondent;
  let context = options.context;
  let definitionRevision = options.definitionRevision;
  let lastKnownRespondentId = respondent?.id;
  let submitGeneration = 0;

  // EVERY data assembly below runs through computeCalculated before notify():
  // calculated values live IN `data`, so piping, conditions, terminal-page
  // detection, and the display row all see them in the same tick — and any
  // stale/forged value under a calculated id is dropped at the same time.
  let resetBaseline: ResponseData = { ...(options.initialData ?? {}) };
  let data: ResponseData = computeCalculated(form, { ...resetBaseline });
  let errors: Record<string, string> = {};
  let serverErrors: Record<string, string> = {};
  const correctedFields = new Set<string>();
  let pageIndex = 0;
  let previewStartPageId: string | undefined;
  const previewHistory: { pageIndex: number; startPageId?: string }[] = [];

  function previewNavigationEnabled(): boolean {
    return (
      options.previewNavigation === true &&
      options.skipValidation === true &&
      !client &&
      !formId &&
      !options.resolveFormId
    );
  }

  function navigationSequence(): string[] {
    return reachablePageSequence(
      form,
      data,
      previewNavigationEnabled() ? previewStartPageId : undefined,
    );
  }

  function rememberPreviewPage(): void {
    if (previewNavigationEnabled()) {
      previewHistory.push({ pageIndex, startPageId: previewStartPageId });
    }
  }
  // The "already submitted" gate reads localStorage, which SSR can't see —
  // checking it during creation makes server HTML (the form) disagree with the
  // client's first render (the success screen) and React logs a hydration
  // mismatch. Start idle and flip right after creation, once hydration matched.
  let status: FormStatus = "idle";
  let restoredSubmission = false;
  let destroyed = false;
  let bootCancelled = false;
  let draftGeneration = 0;
  const discardedDraftGenerations = new Set<number>();
  // Set when a resume link (#fillo-draft=…) can't be adopted (expired/spent/
  // foreign), so the renderer can explain the blank form instead of hiding it.
  let resumeLinkFailed = false;
  queueMicrotask(() => {
    if (destroyed || bootCancelled) return;
    // URL prefill (hidden-field paramName + Tally-style ?fieldId=…) works in
    // EMBEDS too, not just the hosted page — without this, hidden campaign
    // fields silently store nothing. Deferred past hydration (SSR can't see
    // the query string); explicit initialData/typed answers win. Runs BEFORE
    // the already-answered gate below: a scoped browser limit keys on
    // a field (e.g. an article id) whose value often arrives via ?param=…, so
    // it must be merged into `data` before the gate computes its scope key.
    if (typeof location !== "undefined" && location.search) {
      const params = Object.fromEntries(new URLSearchParams(location.search));
      let merged: ResponseData | null = null;
      for (const [key, value] of Object.entries(prefillFromParams(form, params))) {
        if (data[key] === undefined) {
          merged = merged ?? { ...data };
          merged[key] = value;
        }
      }
      if (merged && status === "idle") {
        data = computeCalculated(form, merged);
        notify();
      }
    }
    // Date fields that start on today (`defaultToday`), after URL prefill so a
    // ?date=… link wins. Here and not at creation: "today" is the device's own
    // date, which server-rendered HTML can't know without a hydration mismatch.
    // Before the already-answered gate for the same reason as URL prefill: a
    // limit scoped per date must key on the date the form actually shows.
    const withDates = applyDateDefaults(form, data);
    if (withDates !== data && status === "idle") {
      data = computeCalculated(form, withDates);
      notify();
    }
    if (status === "idle" && hasSubmittedOnce(form, formId, data)) {
      status = "submitted";
      restoredSubmission = true;
      notify();
    }
    // Resume link: an abandonment email lands on #fillo-draft=<id>.<token>.
    // Adopt it as this browser's draft ref, then restore. The adopt call
    // rotates the bearer server-side (the URL token is single-use), so a
    // shared/leaked link can't be used to read what this person then types.
    let adopting = false;
    if (
      form.settings.saveProgress &&
      (!lastKnownRespondentId || respondent?.id) &&
      formId &&
      client &&
      typeof location !== "undefined" &&
      location.hash.includes("fillo-draft=")
    ) {
      const match = /fillo-draft=([^&]+)/.exec(location.hash);
      let raw = "";
      try {
        raw = match?.[1] ? decodeURIComponent(match[1]) : "";
      } catch {
        // A malformed URL still gets the ordinary local-draft fallback below.
      }
      const dot = raw.indexOf(".");
      if (dot > 0 && dot < raw.length - 1) {
        adopting = true;
        const generation = draftGeneration;
        const scope = draftScope;
        const fid = formId;
        const c = client;
        const refVersion = draftRefVersion(fid);
        const respondentId = respondent?.id;
        const did = raw.slice(0, dot);
        const dtok = raw.slice(dot + 1);
        c.getDraft(did, dtok, true)
          .then((d) => {
            scope.refs.set(generation, { id: did, token: d.token ?? dtok });
            if (!draftWorkCurrent(generation, fid, c) || draftRefVersion(fid) !== refVersion) {
              cleanUpStaleCreatedDraft(fid, c, generation, refVersion, respondentId, {
                id: did,
                token: d.token ?? dtok,
                existing: true,
              });
              return;
            }
            writeDraftRef(fid, { id: did, token: d.token ?? dtok }, respondentId);
            // Strip the fragment AFTER the adopt round-trip — a synchronous
            // strip in the boot microtask races host-framework hydration
            // (e.g. Next restoring the URL from router state), so it wouldn't
            // stick. Post-network is safely past hydration.
            try {
              history.replaceState(null, "", location.pathname + location.search);
            } catch {
              // History API unavailable — the token is single-use regardless.
            }
          })
          .catch((err) => {
            if (!draftWorkCurrent(generation, fid, c)) return;
            // Bad/expired/spent/foreign link — fall back to any local draft,
            // but flag it so the renderer can explain the otherwise-blank form
            // ("that link expired — start again") instead of silently dropping
            // the visitor onto an empty fill.
            if (isDraftGone(err)) {
              resumeLinkFailed = true;
              notify();
            }
          })
          .finally(() => {
            if (draftWorkCurrent(generation, fid, c)) maybeRestoreDraft();
          });
      } else {
        resumeLinkFailed = true;
        notify();
      }
    }
    // Saved-progress restore, after the gate and prefill so their values win.
    // Deferred past hydration for the same SSR reason as both of the above.
    if (!adopting) maybeRestoreDraft();
  });
  let submitError: string | undefined;
  let definitionReviewRequired = false;
  const uploadingFields = new Set<string>();

  const listeners = new Set<() => void>();
  // Bots submit in milliseconds; humans don't. Captured at creation.
  const mountedAt = Date.now();
  // Idempotency key for this fill: stable across submit retries of the same
  // answers (a lost ack after the server committed can't create a duplicate),
  // but unique per controller instance so a genuine re-fill is a new response.
  let idempotencyKey = randomSubmissionKey();
  let sessionId: string | null = null;
  let sessionStarted = false;
  let sessionGeneration = 0;

  // Saved-progress drafts (settings.saveProgress). All best-effort: a failed
  // save must never block typing, page nav, or submit.
  let resumedDraft = false;
  let editingPrevious = false;
  // How the server classified the last successful submit. "duplicate" (a
  // verified identify() repeat the server kept) and "updated" (an in-place
  // upsert) drive the success-screen copy so a repeat visitor isn't told a
  // discarded/updated answer was recorded fresh.
  let submissionKind: "created" | "duplicate" | "updated" = "created";
  let editAttempted = false;
  let draftRef: StoredDraftRef | null = null;
  // A scope is retained only by its active async work after a real departure.
  let draftScope = {
    ownerId: lastKnownRespondentId,
    first: draftGeneration,
    last: draftGeneration,
    refs: new Map<number, StoredDraftRef>(),
  };

  function currentDraftRef(fid: string): StoredDraftRef | null {
    // Signing out must not immediately restore the previous person's bearer.
    const ref = readDraftRef(fid, respondent?.id);
    return !respondent?.id && (lastKnownRespondentId || ref?.respondentId) ? null : ref;
  }
  let draftTimer: ReturnType<typeof setTimeout> | null = null;
  let draftChain: Promise<void> = Promise.resolve();
  let draftDirty = false;
  /** Server said drafts can't happen here (setting off, form closed) — stop trying. */
  let draftDisabled = false;
  let draftRestoreAttempted = false;
  let draftAffinityAttempted = false;

  function resetSession() {
    sessionGeneration += 1;
    sessionStarted = false;
    sessionId = null;
  }

  function restartFill() {
    definitionReviewRequired = false;
    correctedFields.clear();
    serverErrors = {};
    idempotencyKey = randomSubmissionKey();
    status = "idle";
    submitError = undefined;
    restoredSubmission = false;
    submissionKind = "created";
    resetSession();
  }

  function freshFillData(): ResponseData {
    const fresh = { ...resetBaseline };
    // Explicit defaults win over the current URL, then date/calculation defaults.
    if (typeof location !== "undefined" && location.search) {
      const params = Object.fromEntries(new URLSearchParams(location.search));
      for (const [key, value] of Object.entries(prefillFromParams(form, params))) {
        if (fresh[key] === undefined) fresh[key] = value;
      }
    }
    return computeCalculated(form, applyDateDefaults(form, fresh));
  }

  function draftWorkCurrent(generation: number, fid: string, c: FilloClient): boolean {
    return !destroyed && draftGeneration === generation && formId === fid && client === c;
  }

  function canInstallDraftRef(
    generation: number,
    fid: string,
    c: FilloClient,
    version: number,
    ownerId?: string,
    id?: string,
  ): boolean {
    return (
      draftWorkCurrent(generation, fid, c) &&
      !discardedDraftGenerations.has(generation) &&
      discardedDraftVersion(fid, ownerId, id) <= version &&
      (draftRefVersion(fid) === version || !readDraftRef(fid))
    );
  }

  function cleanUpStaleCreatedDraft(
    fid: string,
    c: FilloClient,
    generation: number,
    refVersion: number,
    respondentId: string | undefined,
    created: { id: string; token: string; existing?: boolean },
  ): void {
    const currentRef = readDraftRef(fid);
    const discarded =
      discardedDraftGenerations.has(generation) ||
      discardedDraftVersion(fid, respondentId, created.id) > refVersion;
    const samePerson =
      !respondentId || respondentId === (respondent?.id ?? lastKnownRespondentId) || fid !== formId;
    if (currentRef?.id === created.id) {
      // Affinity creates rotate bearers. Verify a differing same-id token before
      // refreshing it; response arrival order alone cannot identify the winner.
      if (!discarded && samePerson && created.existing && currentRef.token !== created.token) {
        const version = draftRefVersion(fid);
        void c
          .getDraft(created.id, created.token)
          .then((saved) => {
            const latest = readDraftRef(fid);
            if (
              draftRefVersion(fid) !== version ||
              latest?.id !== currentRef.id ||
              latest.token !== currentRef.token
            ) {
              if (
                discardedDraftVersion(fid, respondentId, created.id) > refVersion &&
                latest?.id !== created.id
              )
                void c.deleteDraft(created.id, created.token).catch(() => {});
              return;
            }
            if (
              respondentId &&
              respondentId !== (respondent?.id ?? lastKnownRespondentId) &&
              fid === formId
            )
              return;
            const ref = { id: created.id, token: created.token };
            writeDraftRef(fid, ref, respondentId);
            if (draftWorkCurrent(generation, fid, c)) {
              draftRef = ref;
              applyDraftSnapshot(saved);
            }
          })
          .catch(() => {});
      }
      return;
    }
    if (draftRef?.id === created.id) return;
    if (discarded) {
      void c.deleteDraft(created.id, created.token).catch(() => {});
    } else if (
      !currentRef &&
      // Late identify() may attach to this anonymous fill. A different known
      // person must not receive an old person's pending pointer.
      samePerson
    ) {
      // Unmount/context departure invalidates state updates, not saved progress.
      writeDraftRef(fid, { id: created.id, token: created.token }, respondentId);
    }
  }

  function computeSnapshot(): FormControllerState {
    const pageCount = form.pages.length;
    const clamped = Math.min(pageIndex, Math.max(pageCount - 1, 0));
    const page = form.pages[clamped] ?? EMPTY_PAGE;
    return {
      data,
      errors,
      status,
      pageIndex: clamped,
      pageCount,
      page,
      // Whole-form visibility fixpoint (not just this page's fields) so a field
      // gated by a cross-page answer renders/validates exactly when the server
      // keeps it — never a field whose answer submit would silently drop.
      blocks: visiblePageBlocks(form, page, data),
      isFirstPage: clamped === 0,
      // Terminal-aware: true when the current page is the last reachable page OR
      // a matched jump rule ends the form here — so the footer reads Submit and
      // its handler submits. Same shared engine the validator reaches with.
      isLastPage:
        previewNavigationEnabled() && previewStartPageId !== undefined
          ? navigationSequence().at(-1) === page.id
          : isTerminalPage(form, page.id, data),
      uploading: uploadingFields.size > 0,
      submitError,
      definitionReviewRequired,
      restoredSubmission,
      resumedDraft,
      editingPrevious,
      duplicateSubmission: submissionKind === "duplicate",
      updatedSubmission: submissionKind === "updated",
      resumeLinkFailed,
    };
  }

  let snapshot = computeSnapshot();

  function notify() {
    snapshot = computeSnapshot();
    for (const listener of listeners) listener();
  }

  // Fillo has already collected the response when this runs. `onSubmitted` is
  // the caller's "do something afterward" hook (provision, analytics, redirect,
  // their own API) — its errors are theirs to handle and must never revert the
  // submitted state, so they're caught here rather than bubbling into submit().
  function emitSubmitted(responseId: string | undefined, submitted: ResponseData) {
    try {
      onSubmitted?.(responseId, submitted);
    } catch (err) {
      console.error("[fillo] onSubmitted handler threw:", err);
    }
  }

  function validatePage(index: number): Record<string, string> {
    const target = form.pages[index];
    if (!target) return {};
    const pageErrors: Record<string, string> = {};
    for (const block of visiblePageBlocks(form, target, data)) {
      if (!isField(block)) continue;
      // A local preview cannot upload, so its disabled picker cannot satisfy
      // required-file validation. Other fields retain normal Next validation.
      if (previewNavigationEnabled() && block.kind === "file_upload") continue;
      Object.assign(pageErrors, validateFieldResponse(block, data[block.id]).errors);
    }
    return pageErrors;
  }

  // Remember locally invalid roots, including compound repeating-group keys.
  // Server errors remain authoritative until that specific field is edited.
  function rememberInvalidFields(verdict: Record<string, string>) {
    for (const page of form.pages) {
      for (const block of page.blocks) {
        if (!isField(block)) continue;
        if (Object.hasOwn(verdict, block.id) || (block.kind === "repeating_group" && Object.keys(verdict).some((key) => key.startsWith(`${block.id}.`)))) {
          correctedFields.add(block.id);
        }
      }
    }
  }

  function revalidateCorrections(editedId: string) {
    if (correctedFields.size === 0 && Object.keys(errors).length === 0) return;
    const reachablePages = new Set(navigationSequence());
    const visible = new Map(
      form.pages.filter((page) => reachablePages.has(page.id))
        .flatMap((page) => visiblePageBlocks(form, page, data))
        .filter(isField).map((field) => [field.id, field] as const),
    );
    const groups = [...visible.values()].filter((field) => field.kind === "repeating_group")
      .sort((a, b) => b.id.length - a.id.length);
    const byRoot = new Map<string, string[]>();
    const next = Object.fromEntries(Object.entries(errors).filter(([key]) => {
      const root = visible.get(key) ?? groups.find((field) => key.startsWith(`${field.id}.`));
      if (!root) {
        delete serverErrors[key];
        return false;
      }
      const keys = byRoot.get(root.id) ?? [];
      keys.push(key);
      byRoot.set(root.id, keys);
      return true;
    }));
    for (const field of visible.values()) {
      const ownKeys = byRoot.get(field.id) ?? [];
      if (field.id !== editedId && ownKeys.some((key) => Object.hasOwn(serverErrors, key))) continue;
      const shouldCheck = correctedFields.has(field.id) || (field.id === editedId && ownKeys.length > 0);
      if (!shouldCheck) continue;
      for (const key of ownKeys) {
        delete next[key];
        delete serverErrors[key];
      }
      if (uploadingFields.has(field.id)) continue;
      if (options.skipValidation && !(client && formId) && field.kind === "file_upload") continue;
      const verdict = validateFieldResponse(field, data[field.id]).errors;
      Object.assign(next, verdict);
      if (Object.keys(verdict).length > 0) correctedFields.add(field.id);
    }
    errors = next;
  }

  function firstErrorPage(pageErrors: Record<string, string>): number {
    return form.pages.findIndex((page) =>
      visiblePageBlocks(form, page, data).some((block) => {
        if (block.id in pageErrors) return true;
        if (block.kind !== "repeating_group") return false;
        const instances = data[block.id];
        if (!Array.isArray(instances)) return false;
        return instances.some((instance, index) =>
          instance && typeof instance === "object" && !Array.isArray(instance)
            ? visibleGroupChildren(block, instance as GroupInstanceValue).some(
                (child) => `${block.id}.${index}.${child.id}` in pageErrors,
              )
            : false,
        );
      }),
    );
  }

  function draftsEnabled(): boolean {
    return Boolean(!destroyed && form.settings.saveProgress && client && formId && !draftDisabled);
  }

  function knownFieldIds(): Set<string> {
    const ids = new Set<string>();
    for (const page of form.pages) {
      for (const block of page.blocks) if (isField(block)) ids.add(block.id);
    }
    return ids;
  }

  /** Merge a fetched draft into the fill — restore-only keys, clamped page.
   *  No-op once the respondent started typing (their fresh answers win; the
   *  next autosave overwrites the server draft through the same ref). */
  function applyDraftSnapshot(draft: { data?: ResponseData; page?: number }): void {
    if (status !== "idle" || sessionStarted) return;
    const ids = knownFieldIds();
    let merged: ResponseData | null = null;
    for (const [key, value] of Object.entries(draft.data ?? {})) {
      if (data[key] === undefined && ids.has(key)) {
        merged = merged ?? { ...data };
        merged[key] = value as FieldValue;
      }
    }
    const target =
      typeof draft.page === "number" && Number.isFinite(draft.page)
        ? Math.max(0, Math.min(Math.floor(draft.page), form.pages.length - 1))
        : 0;
    const movePage = target > 0 && pageIndex === 0;
    if (!merged && !movePage) return;
    // Persisted drafts (and prefilled previous responses) may carry stale
    // calculated values — restore recomputes them from the merged answers.
    if (merged) data = computeCalculated(form, merged);
    if (movePage) pageIndex = target;
    // Navigation is stateless (recomputed from the reachable sequence), so a
    // resumed draft only sets the page — back()/next() re-derive from here.
    resumedDraft = true;
    notify();
  }

  function maybeRestoreDraft() {
    if (destroyed || status !== "idle" || (!respondent?.id && lastKnownRespondentId)) return;
    if (!draftsEnabled()) {
      // Drafts off (or unavailable): upsert prefill still applies.
      maybePrefillOwnResponse();
      return;
    }
    const fid = formId!;
    const c = client!;
    const generation = draftGeneration;
    const scope = draftScope;
    let refVersion = draftRefVersion(fid);
    const respondentId = respondent?.id;
    const ref = draftRef ?? currentDraftRef(fid);
    if (ref && !draftRestoreAttempted) {
      draftRestoreAttempted = true;
      if (respondentId && !ref.respondentId) {
        writeDraftRef(fid, ref, respondentId);
        refVersion = draftRefVersion(fid);
      }
      draftRef = ref;
      scope.refs.set(generation, ref);
      void c
        .getDraft(ref.id, ref.token)
        .then((draft) => {
          if (draftWorkCurrent(generation, fid, c) && draftRefVersion(fid) === refVersion)
            applyDraftSnapshot(draft);
        })
        .catch((err) => {
          if (!draftWorkCurrent(generation, fid, c) || draftRefVersion(fid) !== refVersion) return;
          // Gone (expired/consumed/deleted) or not ours — drop the ref; the
          // next save creates a fresh draft. Transport blips skip the restore.
          if (isDraftGone(err)) {
            clearDraftRef(fid);
            draftRef = null;
            if (respondent?.hash) maybeRestoreDraft();
          }
        });
      return;
    }
    // No local pointer, but a hashed identity: a VERIFIED respondent can pick
    // up their draft from another device. The server validates the hash and
    // returns the existing draft with a rotated bearer — or a fresh empty one
    // this device fills from here on. Unverifiable hashes get a fresh draft.
    if (!ref && !draftAffinityAttempted && respondent?.hash) {
      draftAffinityAttempted = true;
      void c
        .createDraft(fid, { data: {}, page: 0, respondent })
        .then((created) => {
          scope.refs.set(generation, created);
          if (
            !canInstallDraftRef(generation, fid, c, refVersion, respondentId, created.id) ||
            draftRef
          ) {
            cleanUpStaleCreatedDraft(fid, c, generation, refVersion, respondentId, created);
            return;
          }
          draftRef = { id: created.id, token: created.token };
          writeDraftRef(fid, draftRef, respondentId);
          if (created.existing) {
            const installedVersion = draftRefVersion(fid);
            return c.getDraft(created.id, created.token).then((draft) => {
              if (draftWorkCurrent(generation, fid, c) && draftRefVersion(fid) === installedVersion)
                applyDraftSnapshot(draft);
            });
          }
          // No in-progress draft anywhere — on an upsert form, prefill the
          // person's LIVING response for editing instead.
          maybePrefillOwnResponse();
        })
        .catch((err) => {
          if (!draftWorkCurrent(generation, fid, c)) return;
          // A standing 4xx (setting off, closed) won't change — stay stopped.
          // Transport blips may retry on the next context change.
          if (
            !(
              isFilloError(err) &&
              err.status !== undefined &&
              err.status >= 400 &&
              err.status < 500
            )
          ) {
            draftAffinityAttempted = false;
          }
        });
    }
  }

  /**
   * onRepeat "update" + verified identity: load the person's own living
   * response and prefill it for editing (draft snapshots win — they're the
   * newer unsaved edits — so this only runs when no draft applied). The
   * server 404s unverified identities; treated as "nothing to prefill".
   */
  function maybePrefillOwnResponse() {
    if (editAttempted || form.settings.responseLimit?.onRepeat !== "update") return;
    if (!client || !formId || !respondent?.hash || status !== "idle") return;
    editAttempted = true;
    const c = client;
    const fid = formId;
    const generation = draftGeneration;
    // For a field-scoped limit (one response per article/product), fetch only
    // THIS scope's response — same key the server dedups on. The scope value
    // usually arrives via ?param before prefill runs; if it's absent the server
    // 404s (nothing to prefill) rather than returning another scope's answers.
    const scopeValue = responseScopeValue(form.settings, data) ?? undefined;
    void c
      .fetchOwnResponse(fid, respondent, scopeValue)
      .then((own) => {
        if (
          !draftWorkCurrent(generation, fid, c) ||
          !own ||
          status !== "idle" ||
          sessionStarted ||
          resumedDraft
        )
          return;
        applyDraftSnapshot({ data: own.data, page: 0 });
        if (resumedDraft) {
          // applyDraftSnapshot flags resumedDraft; reclassify — this is a
          // previous SUBMISSION being edited, not an in-progress draft.
          resumedDraft = false;
          editingPrevious = true;
          notify();
        }
      })
      .catch(() => {
        // Best-effort prefill — a blip just means a blank form.
      });
  }

  function persistDraft(keepalive = false) {
    if (draftTimer) {
      clearTimeout(draftTimer);
      draftTimer = null;
    }
    if (!draftsEnabled() || status !== "idle" || !draftDirty) return;
    const fid = formId!;
    const c = client!;
    const generation = draftGeneration;
    const scope = draftScope;
    draftDirty = false;
    const queuedRespondent = respondent;
    const queuedOwnerId = respondent?.id ?? lastKnownRespondentId;
    const queuedPayload = { data, page: Math.max(0, Math.min(pageIndex, form.pages.length - 1)) };
    const queuedRef = draftRef ?? currentDraftRef(fid);
    const queuedVersion = draftRefVersion(fid);
    const discarded = () =>
      discardedDraftGenerations.has(generation) ||
      discardedDraftVersion(fid, queuedOwnerId, queuedRef?.id) > queuedVersion;
    // Current work reads fresh answers. Departed work saves its captured fill,
    // including work queued just before unmount; explicit discard cancels both.
    draftChain = draftChain.then(async () => {
      if (discarded()) return;
      const current = draftWorkCurrent(generation, fid, c);
      let refVersion = current ? draftRefVersion(fid) : queuedVersion;
      const person = current ? respondent : queuedRespondent;
      const respondentId = current ? (respondent?.id ?? lastKnownRespondentId) : queuedOwnerId;
      const payload = current
        ? { data, page: Math.max(0, Math.min(pageIndex, form.pages.length - 1)) }
        : queuedPayload;
      const owned = scope.refs.get(generation);
      const stored = readDraftRef(fid, respondentId);
      const ref = current
        ? (draftRef ?? currentDraftRef(fid))
        : (queuedRef ??
          (owned?.id === stored?.id && owned?.token === stored?.token ? stored : null));
      if (!current && ref && ref !== queuedRef) refVersion = draftRefVersion(fid);
      try {
        if (ref) {
          try {
            await c.saveDraft(
              ref.id,
              ref.token,
              payload,
              keepalive ? { keepalive: true } : undefined,
            );
            if (draftWorkCurrent(generation, fid, c) && draftRefVersion(fid) === refVersion)
              draftRef = ref;
            return;
          } catch (err) {
            if (discarded() || draftRefVersion(fid) !== refVersion) return;
            if (!isDraftGone(err)) throw err;
            clearDraftRef(fid);
            refVersion = draftRefVersion(fid);
            if (draftWorkCurrent(generation, fid, c)) draftRef = null;
          }
        }
        const created = await c.createDraft(
          fid,
          person?.hash ? { ...payload, respondent: person } : payload,
        );
        scope.refs.set(generation, created);
        if (!canInstallDraftRef(generation, fid, c, refVersion, respondentId, created.id)) {
          cleanUpStaleCreatedDraft(fid, c, generation, refVersion, respondentId, created);
          return;
        }
        draftRef = { id: created.id, token: created.token };
        writeDraftRef(fid, draftRef, respondentId);
        if (created.existing) draftDirty = true;
      } catch (err) {
        if (!draftWorkCurrent(generation, fid, c)) return;
        if (
          isFilloError(err) &&
          err.status !== undefined &&
          err.status >= 400 &&
          err.status < 500 &&
          err.status !== 429
        )
          draftDisabled = true;
        else draftDirty = true;
      }
    });
  }

  function scheduleDraftSave() {
    if (!draftsEnabled() || status !== "idle") return;
    draftDirty = true;
    if (draftTimer) clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      draftTimer = null;
      persistDraft();
    }, DRAFT_DEBOUNCE_MS);
  }

  /** Immediate save at a meaningful checkpoint (page transition). */
  function checkpointDraft() {
    if (!draftsEnabled() || (!sessionStarted && !draftRef)) return;
    draftDirty = true;
    persistDraft();
  }

  function discardDraftState(
    fid = formId,
    generation = draftGeneration,
    clearStored = true,
    ownerId = draftScope.ownerId,
  ) {
    discardedDraftGenerations.add(generation);
    if (fid && clearStored) clearDraftRef(fid, true, ownerId);
    if (generation !== draftGeneration || fid !== formId) return;
    for (let g = draftScope.first; g <= draftScope.last; g++) discardedDraftGenerations.add(g);
    bootCancelled = true;
    submitGeneration += 1;
    draftGeneration += 1;
    draftScope = {
      ownerId: respondent?.id ?? lastKnownRespondentId,
      first: draftGeneration,
      last: draftGeneration,
      refs: new Map(),
    };
    draftChain = Promise.resolve();
    if (draftTimer) {
      clearTimeout(draftTimer);
      draftTimer = null;
    }
    draftDirty = false;
    draftRef = null;
  }

  function setValue(fieldId: string, value: FieldValue) {
    // Open a funnel session on first interaction (Fillo-backed forms only).
    if (!sessionStarted && client && formId) {
      sessionStarted = true;
      const c = client,
        fid = formId,
        generation = sessionGeneration;
      void c.startSession(fid, form.pages.length).then((id) => {
        if (!destroyed && generation === sessionGeneration && client === c && formId === fid)
          sessionId = id;
      });
    }
    data = computeCalculated(form, { ...data, [fieldId]: value });
    onChange?.(data);
    submitError = undefined;
    revalidateCorrections(fieldId);
    notify();
    scheduleDraftSave();
  }

  function setUploading(fieldId: string, busy: boolean) {
    if (busy) {
      uploadingFields.add(fieldId);
      // Starting a valid upload is the file field's correction gesture. Drop
      // its stale validation immediately instead of showing "required" beside
      // live progress; the field is re-checked on the next submit.
      if (fieldId in errors) {
        errors = Object.fromEntries(Object.entries(errors).filter(([k]) => k !== fieldId));
      }
    } else {
      uploadingFields.delete(fieldId);
    }
    notify();
  }

  /**
   * The current page's position in the reachable sequence. Navigation is
   * STATELESS — there is no visited stack to desync; back()/next() re-derive
   * from this walk every time (a resume, a failed-submit reposition, or a
   * changed answer just moves pageIndex, and the flow recomputes). When the
   * current page is OFF the sequence (e.g. answers changed after a draft
   * resumed onto a now-skipped page), snap deterministically to the nearest
   * reachable page: the LAST sequence entry whose form index is <= the current
   * index, else the first reachable page — so the respondent is never stranded
   * on, or navigated toward, a page the server would drop.
   */
  function currentSeqPosition(seq: string[]): number {
    if (seq.length === 0) return -1;
    const pageCount = form.pages.length;
    const clamped = Math.min(pageIndex, Math.max(pageCount - 1, 0));
    const currentId = form.pages[clamped]?.id;
    const exact = currentId === undefined ? -1 : seq.indexOf(currentId);
    if (exact >= 0) return exact;
    let fallback = 0;
    for (let i = 0; i < seq.length; i++) {
      const idx = form.pages.findIndex((p) => p.id === seq[i]);
      if (idx >= 0 && idx <= clamped) fallback = i;
    }
    return fallback;
  }

  function next() {
    const pageCount = form.pages.length;
    const clamped = Math.min(pageIndex, Math.max(pageCount - 1, 0));
    if (!options.skipValidation || options.previewNavigation === true) {
      const pageErrors = validatePage(clamped);
      errors = pageErrors;
      serverErrors = {};
      rememberInvalidFields(pageErrors);
      if (Object.keys(pageErrors).length > 0) {
        notify();
        return;
      }
    }
    // Advance over the shared reachable sequence — the SAME walk the server
    // validates with, so render and validate never disagree about flow. The
    // sequence is finite and deduped, so this is inherently cycle-safe: a
    // backward jump is broken at the revisit, leaving the pre-revisit page as
    // the last (terminal) entry. Terminal → submit, exactly as pressing Submit
    // on the last page would (an "end" outcome and auto-submit both flow here).
    const current = form.pages[clamped];
    const seq = navigationSequence();
    const pos = currentSeqPosition(seq);
    const terminal =
      (previewNavigationEnabled() && previewStartPageId !== undefined
        ? seq.at(-1) === current?.id
        : current
          ? isTerminalPage(form, current.id, data)
          : true) ||
      pos < 0 ||
      pos + 1 >= seq.length;
    if (terminal) {
      void submit();
      return;
    }
    const nextIndex = form.pages.findIndex((p) => p.id === seq[pos + 1]);
    rememberPreviewPage();
    pageIndex = nextIndex >= 0 ? nextIndex : Math.min(clamped + 1, pageCount - 1);
    if (sessionId && client) client.reportProgress(sessionId, { furthestPage: pageIndex });
    notify();
    checkpointDraft();
  }

  function back() {
    errors = {};
    const previous = previewNavigationEnabled() ? previewHistory.pop() : undefined;
    if (previous) {
      pageIndex = Math.min(previous.pageIndex, form.pages.length - 1);
      previewStartPageId = previous.startPageId;
      submitError = undefined;
      notify();
      return;
    }
    // Step to the previous page in the reachable sequence — for a no-jump form
    // that is exactly index-1 (seq is [p0…pN]); across a forward jump it returns
    // to the page actually visited (the source), not the skipped one. Stateless:
    // recomputed from the walk, so it can never desync from a repositioned page.
    const seq = reachablePageSequence(form, data);
    const pos = currentSeqPosition(seq);
    if (pos > 0) {
      const prevIndex = form.pages.findIndex((p) => p.id === seq[pos - 1]);
      pageIndex =
        prevIndex >= 0 ? prevIndex : Math.max(Math.min(pageIndex, form.pages.length - 1) - 1, 0);
    } else if (seq.length > 0) {
      // At (or before) the first reachable page → clamp to it (no-op back).
      const firstIndex = form.pages.findIndex((p) => p.id === seq[0]);
      pageIndex = firstIndex >= 0 ? firstIndex : 0;
    }
    notify();
    checkpointDraft();
  }

  function skipPreviewPage() {
    if (
      !previewNavigationEnabled() ||
      status === "submitting" ||
      status === "submitted" ||
      pageIndex >= form.pages.length - 1
    )
      return;
    rememberPreviewPage();
    pageIndex += 1;
    // A skipped-to page may be outside the answer's normal route. Walk that
    // branch with the same core logic, retaining all fields for conditions.
    previewStartPageId = form.pages[pageIndex]?.id;
    errors = {};
    submitError = undefined;
    notify();
  }

  async function submit() {
    if (destroyed || status === "submitting" || status === "submitted") return;
    if (previewNavigationEnabled()) {
      // A skipped-to page can be outside validateResponse's normal route.
      // Its visible controls still behave like a form when Submit is pressed.
      errors = validatePage(pageIndex);
      serverErrors = {};
      rememberInvalidFields(errors);
      if (Object.keys(errors).length > 0) {
        notify();
        return;
      }
    }
    const result = validateResponse(form, data);
    if (!result.ok) {
      const transportlessPreview = options.skipValidation && !(client && formId);
      const previewErrors = transportlessPreview
        ? Object.fromEntries(
            Object.entries(result.errors).filter(([fieldId]) =>
              form.pages.every((page) =>
                page.blocks.every(
                  (block) =>
                    !(isField(block) && block.id === fieldId && block.kind === "file_upload"),
                ),
              ),
            ),
          )
        : result.errors;
      if (transportlessPreview && Object.keys(previewErrors).length === 0) {
        errors = {};
        status = "submitted";
        notify();
        emitSubmitted(undefined, data);
        return;
      }
      errors = previewErrors;
      serverErrors = {};
      rememberInvalidFields(previewErrors);
      // Jump to the first page with a *visible* erroring field — never to a page
      // where the error is on a field currently hidden by conditional logic
      // (that would show the user a page with no visible error). If none is
      // visible on any page, stay put; the errors are still surfaced via notify.
      const firstBad = firstErrorPage(previewErrors);
      if (firstBad >= 0) {
        pageIndex = firstBad;
        previewStartPageId = undefined;
        previewHistory.length = 0;
      }
      notify();
      return;
    }

    const submitClient = client;
    const generation = draftGeneration;
    const submissionGeneration = submitGeneration;
    const submittedScope = draftScope;
    const submittedForm = form;
    const submitRespondent = respondent;
    const submittedSession = sessionId;
    const submittedKey = idempotencyKey;
    let targetId = formId;
    const currentSubmit = () =>
      !destroyed && submissionGeneration === submitGeneration && client === submitClient;

    const reviewChangedDefinition = async () => {
      definitionReviewRequired = true;
      const refresh = options.onDefinitionChanged;
      try {
        if (refresh) await refresh();
      } catch (error) {
        if (!currentSubmit()) return;
        status = "idle";
        submitError = respondentErrorStrings.formUnavailable;
        notify();
        throw error;
      }
      if (!currentSubmit()) return;
      errors = {};
      serverErrors = {};
      pageIndex = 0;
      status = "idle";
      submitError = refresh ? respondentErrorStrings.definitionUpdated : respondentErrorStrings.formUnavailable;
      notify();
    };

    // Re-resolve code-defined forms immediately before every submit. Besides
    // recovering from a mount-time failure, this prevents a previously cached
    // schema from submitting after a different live version was published.
    // Answers are validated and held while the bounded resolver runs.
    if (submitClient && options.resolveFormId) {
      status = "submitting";
      submitError = undefined;
      notify();
      try {
        targetId = await options.resolveFormId();
        if (!currentSubmit()) return;
        formId = targetId;
      } catch (err) {
        if (!currentSubmit()) throw err;
        if (isFilloError(err) && err.code === "form_schema_changed" && options.onDefinitionChanged) {
          await reviewChangedDefinition();
          return;
        }
        status = "idle";
        // Read the flag at submit time (not captured at creation) so a
        // renderer whose dev-chrome gate settles after mount is honored.
        submitError = syncResolutionFailureMessage(
          err,
          options.verboseResolutionErrors === true,
          respondentErrorStrings,
        );
        notify();
        throw err;
      }
    }

    if (submitClient && targetId) {
      // A browser-scoped limit uses a persistent per-visitor key (which also
      // gates the form to a single response); every other form sends the per-fill
      // idempotency key so a retry after a lost ack can't duplicate the response.
      const visitorKey =
        submittedForm.settings.responseLimit?.by === "browser"
          ? ensureSubmissionKey(visitorSubmissionKeyId(submittedForm, targetId, result.data))
          : undefined;
      const submissionKey = visitorKey ?? submittedKey;
      // Completing a saved-progress fill deletes the draft with the response
      // commit, so it can't be resumed after submitting.
      const submitDraft = submittedForm.settings.saveProgress
        ? (draftRef ?? currentDraftRef(targetId))
        : null;
      const submitRefVersion = draftRefVersion(targetId);
      // Human-verification challenge (Turnstile). Read the token lazily so a
      // just-refreshed token is picked up. If the form requires a challenge but
      // it hasn't been solved yet, don't fire a submit the server will reject —
      // hold and prompt. (The renderer also keeps the submit button disabled
      // until solved; this covers headless/auto-submit paths.)
      const challengeToken = options.challengeRequired ? options.getChallengeToken?.() : undefined;
      if (options.challengeRequired && !challengeToken) {
        status = "idle";
        submitError = respondentErrorStrings.challengeIncomplete;
        notify();
        return;
      }
      status = "submitting";
      submitError = undefined;
      notify();
      let res: SubmitResult;
      try {
        res = await submitClient.submit(targetId, result.data, {
          context,
          definitionRevision,
          hp: options.getHoneypot?.() ?? "",
          elapsedMs: Date.now() - mountedAt,
          surface: options.surface ?? "headless",
          attribution: browserAttribution(),
          submissionKey,
          draft: submitDraft ? { id: submitDraft.id, token: submitDraft.token } : undefined,
          respondent: submitRespondent,
          challengeToken,
        });
      } catch (err) {
        if (!currentSubmit()) throw err;
        if (isFilloError(err) && err.code === "form_revision_changed") {
          await reviewChangedDefinition();
          return;
        }
        status = "idle";
        // A failed human-verification challenge (stale/replayed/invalid token) is
        // a distinct, recoverable state: reset the widget for a fresh token and
        // ask the person to retry, rather than showing a generic transport error.
        // Handled (not rethrown) so it doesn't surface as an unhandled rejection.
        if (isFilloError(err) && err.code === "challenge_failed") {
          submitError = respondentErrorStrings.challengeRetry;
          options.onChallengeFailed?.();
          notify();
          return;
        }
        // Transport failure — Fillo did NOT collect. Revert so the form can retry.
        submitError = submitFailureMessage(err, respondentErrorStrings);
        notify();
        throw err;
      }
      if (!res.ok) {
        if (!currentSubmit()) return;
        errors = res.errors ?? {};
        serverErrors = { ...errors };
        // The server rejected a field that may live on another page. Mirror the
        // local path: jump to the first page showing an erroring field so the
        // respondent sees what to fix. If every erroring field is currently
        // hidden by logic (no page can display it), the submit button would
        // otherwise be a silent no-op — surface a generic error instead.
        const firstBad = firstErrorPage(errors);
        if (firstBad >= 0) pageIndex = firstBad;
        else submitError = respondentErrorStrings.reviewAnswers;
        status = "idle";
        notify();
        return;
      }
      const completedSession = currentSubmit() ? sessionId : submittedSession;
      if (completedSession) submitClient.reportProgress(completedSession, { completed: true });
      // Persist only for a browser limit (to gate the form); a plain form keeps
      // no local record, so it stays re-fillable after success.
      if (visitorKey)
        markSubmitted(visitorSubmissionKeyId(submittedForm, targetId, result.data), res.responseId);
      // Delete an owned draft created/rotated after the submitted snapshot;
      // discard fences later creates and cancels queued autosaves.
      const currentSubmitAfterDiscard = currentSubmit();
      const candidates = [...submittedScope.refs.values()];
      if (currentSubmitAfterDiscard && draftRef) candidates.push(draftRef);
      const owned = [
        ...new Map(candidates.map((ref) => [JSON.stringify([ref.id, ref.token]), ref])).values(),
      ];
      for (const ref of owned) {
        if (ref.id !== submitDraft?.id || ref.token !== submitDraft?.token)
          void submitClient.deleteDraft(ref.id, ref.token).catch(() => {});
      }
      const stored = readDraftRef(targetId);
      const ownsStored =
        (!stored && draftRefVersion(targetId) === submitRefVersion) ||
        Boolean(
          stored &&
            [...owned, submitDraft].some(
              (ref) => ref?.id === stored.id && ref.token === stored.token,
            ),
        );
      // Same-fill identification can advance draft generations during submit.
      // Fence every generation of this fill without invalidating another fill.
      for (let g = submittedScope.first; g <= submittedScope.last; g++)
        discardedDraftGenerations.add(g);
      discardDraftState(
        targetId,
        currentSubmitAfterDiscard ? draftGeneration : generation,
        ownsStored,
        submittedScope.ownerId,
      );
      if (!currentSubmitAfterDiscard) return;
      submissionKind = res.duplicate ? "duplicate" : res.updated ? "updated" : "created";
      status = "submitted";
      notify();
      emitSubmitted(res.responseId, result.data);
      return;
    }

    if (options.skipValidation) {
      // Builder/preview with no transport — complete locally so the owner can
      // see the success screen.
      status = "submitted";
      notify();
      emitSubmitted(undefined, result.data);
      return;
    }

    // Real embed that can't submit: never fake success — that would silently
    // drop the respondent's answers. Stay un-submitted and surface it loudly,
    // with the right diagnosis (missing client vs missing sync target).
    if (client && !formId) warnNoFormId();
    else warnNoClient();
    status = "error";
    notify();
  }

  return {
    getState: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    setValue,
    setUploading,
    next,
    skipPreviewPage,
    back,
    submit,
    setContext(ctx) {
      const transportChanged =
        ("formId" in ctx && ctx.formId !== formId) || ("client" in ctx && ctx.client !== client);
      const personChanged =
        "respondent" in ctx &&
        Boolean(
          (respondent?.id && !ctx.respondent?.id) ||
            (ctx.respondent?.id &&
              lastKnownRespondentId &&
              lastKnownRespondentId !== ctx.respondent.id),
        );
      const contextChanged =
        transportChanged ||
        ("respondent" in ctx &&
          (ctx.respondent?.id !== respondent?.id || ctx.respondent?.hash !== respondent?.hash));
      if (contextChanged) {
        draftGeneration += 1;
        draftChain = Promise.resolve();
        if (transportChanged || personChanged) {
          submitGeneration += 1;
          draftScope = {
            ownerId:
              "respondent" in ctx
                ? (ctx.respondent?.id ?? lastKnownRespondentId)
                : (respondent?.id ?? lastKnownRespondentId),
            first: draftGeneration,
            last: draftGeneration,
            refs: new Map(),
          };
          if (personChanged) restartFill();
          else {
            if (status === "submitting") status = "idle";
            resetSession();
          }
        } else {
          draftScope.last = draftGeneration;
          draftScope.ownerId = ctx.respondent?.id ?? lastKnownRespondentId;
        }
        if (personChanged) {
          resetBaseline = {};
          resumedDraft = false;
          editingPrevious = false;
          errors = {};
          correctedFields.clear();
          pageIndex = 0;
        }
        if (transportChanged || personChanged) {
          if (draftTimer) clearTimeout(draftTimer);
          draftTimer = null;
          draftDirty = false;
        }
        draftRef = null;
        draftRestoreAttempted = false;
        draftAffinityAttempted = false;
        editAttempted = false;
        draftDisabled = false;
      }
      if ("formId" in ctx) formId = ctx.formId;
      if ("client" in ctx) client = ctx.client;
      if ("context" in ctx) context = ctx.context;
      if ("definitionRevision" in ctx) definitionRevision = ctx.definitionRevision;
      if ("respondent" in ctx) {
        respondent = ctx.respondent;
        if (respondent?.id) lastKnownRespondentId = respondent.id;
      }
      if (ctx.respondentErrorStrings) {
        respondentErrorStrings = {
          ...DEFAULT_RESPONDENT_ERROR_STRINGS,
          ...ctx.respondentErrorStrings,
        };
      }
      if (ctx.form && ctx.form !== form) {
        const next = normalizeFormSchema(ctx.form);
        if (!next.ok) throw new Error(`Invalid form schema: ${next.error}`);
        form = next.schema!;
        // A schema edit can add/change/remove calculations — recompute so the
        // next snapshot's data agrees with the new form (same-tick rule above).
        data = computeCalculated(form, data);
        revalidateCorrections("");
      }
      if (personChanged) data = freshFillData();
      if (status === "idle" && hasSubmittedOnce(form, formId, data)) {
        status = "submitted";
        restoredSubmission = true;
      }
      // Code-defined forms bind formId after an async sync — the creation-time
      // restore couldn't run then, so try again now that the target is known.
      maybeRestoreDraft();
      notify(); // context/schema changed → recompute blocks/page and re-render
    },
    flushDraft() {
      // Pending debounced changes are dirty already; a no-op otherwise.
      persistDraft(true);
    },
    resetDraft() {
      if (status === "submitting") return;
      const ref = draftRef ?? (formId ? currentDraftRef(formId) : null);
      const stored = formId ? readDraftRef(formId) : null;
      const ownsStored =
        !stored || Boolean(ref && ref.id === stored.id && ref.token === stored.token);
      discardDraftState(formId, draftGeneration, ownsStored);
      restartFill();
      if (ref && client) void client.deleteDraft(ref.id, ref.token).catch(() => {});
      data = freshFillData();

      errors = {};
      correctedFields.clear();
      pageIndex = 0;
      previewStartPageId = undefined;
      previewHistory.length = 0;
      submitError = undefined;
      resumedDraft = false;
      editingPrevious = false;
      if (hasSubmittedOnce(form, formId, data)) {
        status = "submitted";
        restoredSubmission = true;
      }
      notify();
    },
    destroy() {
      destroyed = true;
      submitGeneration += 1;
      draftGeneration += 1;
      if (draftTimer) {
        clearTimeout(draftTimer);
        draftTimer = null;
      }
      listeners.clear();
    },
  };
}
