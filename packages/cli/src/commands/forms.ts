import { readFileSync } from "node:fs";
import { isAbsolute, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { allFields, validateFormSchema } from "@usefillo/core";
import { api, readJson, requireToken, SYNC_TOKEN_ENV } from "../lib/api.js";
import { readConfig } from "../lib/config.js";
import { type Flags, flagString } from "../lib/flags.js";
import {
  ansiEnabled,
  bold,
  die,
  dim,
  emitProgress,
  emitResult,
  failMark,
  jsonMode,
  okMark,
  terminalText,
} from "../lib/output.js";
import type { Command } from "../lib/registry.js";

const MAX_STDIN_SCHEMA_BYTES = 1024 * 1024;

async function list(flags: Flags) {
  const res = await api("/cli/forms", { token: requireToken() });
  if (!res.ok) die(`list failed (${res.status}).`);
  const body = (await readJson(res)) as {
    forms: Array<{ id: string; name: string; status: string; url: string }>;
  };
  if (jsonMode(flags)) return emitResult(body);
  const { forms } = body;
  if (!forms.length) return console.log("  No forms yet.");
  for (const f of forms) {
    console.log(
      `  ${f.status === "published" ? liveDot() : "○"} ${terminalText(f.name)}  ${dim(f.id)}  ${dim(f.url)}`,
    );
  }
}

const liveDot = () => (ansiEnabled() ? "\x1b[32m●\x1b[0m" : "●");

async function status(handle: string | undefined, flags: Flags) {
  if (!handle) die("Usage: fillo status <formId|handle>");
  const res = await api(`/cli/forms/${encodeURIComponent(handle)}`, { token: requireToken() });
  if (res.status === 401) die("Token invalid — run `fillo login` again.");
  if (res.status === 404) {
    // The real route always 404s with a JSON error body; an older deployment
    // without GET /cli/forms/[form] serves Next's HTML 404 instead. Don't read
    // that as "the form doesn't exist".
    try {
      JSON.parse(await res.text());
    } catch {
      die(
        "This Fillo server does not support `fillo status` yet. " +
          "Update the deployment, or check the form in the dashboard.",
      );
    }
    die(`No form matches "${handle}" in this workspace. Run \`fillo list\` to see its forms.`);
  }
  // The status body IS the form, bare, exactly as the `fsk_` twin returns it.
  // `--json` still prints it under `form`: that is this CLI's own contract.
  const body = (await readJson(res)) as {
    id?: string;
    name?: string;
    status?: "draft" | "published";
    staged?: boolean;
    url?: string;
    hostedUrl?: string | null;
    warning?: string;
    warningCode?: string;
    warningUrl?: string;
    error?: string;
  };
  if (!res.ok || !body.id) die(body.error ?? `status failed (${res.status}).`);
  if (jsonMode(flags)) return emitResult({ form: body });
  const form = body as typeof body & {
    id: string;
    name: string;
    status: "draft" | "published";
    url: string;
    hostedUrl?: string | null;
  };
  console.log(
    `  ${form.status === "published" ? liveDot() : "○"} ${terminalText(form.name)}  ${dim(form.id)}`,
  );
  console.log(`  Status: ${bold(form.staged ? "staged" : form.status)}`);
  if (form.status === "published") printPublishedLinks(form);
  else if (form.hostedUrl === null) console.log(`  Dashboard: ${terminalText(form.url)}`);
  else console.log(`  ${dim(`Publishes to ${form.url}`)}`);
  if (form.staged) {
    console.log(`  ${dim("Staged changes are waiting for review in the Fillo dashboard.")}`);
  }
  if (form.warning) {
    const pending = form.status !== "published" || form.staged === true;
    console.log(`  ${dim(pending ? `Before publishing: ${form.warning}` : form.warning)}`);
  }
  if (form.warningUrl) console.log(`  Storage settings: ${terminalText(form.warningUrl)}`);
}

async function publish(handle: string | undefined, flags: Flags) {
  if (!handle)
    die(
      "Usage: fillo publish <form> --expected-fingerprint <reviewed fingerprint> [--allow-breaking]",
    );
  const expectedFingerprint = flagString(flags, "expected-fingerprint");
  if (!expectedFingerprint || !/^[a-f0-9]{64}$/.test(expectedFingerprint)) {
    die(
      "Review the full draft with `fillo pull <form> --json`, then pass its expectedFingerprint with --expected-fingerprint.",
    );
  }
  const res = await api(`/cli/forms/${encodeURIComponent(handle)}/publish`, {
    method: "POST",
    token: requireToken(),
    body: JSON.stringify({
      expectedFingerprint,
      ...(flags["allow-breaking"] === true ? { allowBreaking: true } : {}),
    }),
  });
  if (res.status === 401) die("Token invalid — run `fillo login` again.");
  if (res.status === 404) {
    // Same older-deployment guard as `fillo status`: a server without the
    // publish route serves Next's HTML 404 — don't read that as "no form".
    try {
      JSON.parse(await res.text());
    } catch {
      die(
        "This Fillo server does not support `fillo publish` yet. " +
          "Update the deployment, or publish the form from the dashboard.",
      );
    }
    die(`No form matches "${handle}" in this workspace. Run \`fillo list\` to see its forms.`);
  }
  const body = (await readJson(res)) as {
    form?: { id: string; name: string; slug: string; status: "published"; url: string; hostedUrl?: string | null };
    changed?: boolean;
    error?: string;
    code?: string;
    breakingFields?: string[];
    warningUrl?: string;
  };
  if (res.status === 409 && body.code === "breaking_changes") {
    // Even on failure, --json keeps its contract: the server's structured
    // refusal is the one JSON document on stdout; stderr stays JSON progress.
    if (jsonMode(flags)) {
      emitResult(body);
      emitProgress({
        status: "error",
        error: body.error ?? "Staged changes require --allow-breaking to publish.",
        code: body.code,
        breakingFields: body.breakingFields,
      });
      process.exit(1);
    }
    const fields = Array.isArray(body.breakingFields)
      ? body.breakingFields.filter((f): f is string => typeof f === "string")
      : [];
    console.error(
      `${failMark()} Not published — the staged changes remove or re-type fields that existing responses answered.`,
    );
    if (fields.length) console.error(`  Fields: ${terminalText(fields.join(", "))}`);
    console.error(
      `  ${dim("Recorded answers are kept, but the live form, grid, and exports stop showing these fields.")}`,
    );
    console.error("  Re-run with --allow-breaking to publish anyway.");
    process.exit(1);
  }
  if (res.status === 409 && typeof body.warningUrl === "string" && body.warningUrl) {
    if (jsonMode(flags)) {
      emitResult(body);
      emitProgress({
        status: "error",
        error: body.error ?? `publish failed (${res.status}).`,
        warningUrl: body.warningUrl,
      });
      process.exit(1);
    }
    // A storage-blocked publish carries the same settings deep-link as push.
    console.error(`${failMark()} ${terminalText(body.error ?? `publish failed (${res.status}).`)}`);
    console.error(`  Storage settings: ${terminalText(body.warningUrl)}`);
    process.exit(1);
  }
  if (!res.ok || !body.form) die(body.error ?? `publish failed (${res.status}).`);
  if (jsonMode(flags)) return emitResult(body);
  const form = body.form;
  if (body.changed === false) {
    console.log(
      `\n  ${okMark()} ${bold(terminalText(form.name))} is already live — nothing staged to publish.`,
    );
  } else {
    console.log(`\n  ${okMark()} Published ${bold(terminalText(form.name))}  ${dim(form.id)}`);
  }
  printPublishedLinks(form);
}

async function loadResponseData(file: string): Promise<Record<string, unknown>> {
  let value: unknown;
  if (file === "-") {
    try {
      const chunks: Buffer[] = [];
      let bytes = 0;
      for await (const chunk of process.stdin) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        bytes += buffer.byteLength;
        if (bytes > MAX_STDIN_SCHEMA_BYTES) {
          die("The response data on stdin is too large (maximum 1 MB).");
        }
        chunks.push(buffer);
      }
      const input = Buffer.concat(chunks).toString("utf8");
      if (!input.trim()) {
        die("stdin is empty — pipe one JSON answer object to `fillo test-response <form> -`.");
      }
      value = JSON.parse(input);
    } catch (error) {
      die(`Couldn't read response data from stdin: ${(error as Error).message}`);
    }
  } else {
    const abs = isAbsolute(file) ? file : resolve(process.cwd(), file);
    if (!abs.endsWith(".json")) {
      die("Test response data must be a .json file (or - for JSON on stdin).");
    }
    try {
      value = JSON.parse(readFileSync(abs, "utf8"));
    } catch (error) {
      die(`Couldn't read ${file}: ${(error as Error).message}`);
    }
  }
  if (!isRecord(value)) {
    die("Test response data must be one JSON object keyed by field id.");
  }
  return value;
}

async function testResponse(handle: string | undefined, file: string | undefined) {
  if (!handle || !file) {
    die("Usage: fillo test-response <formId|handle> <answers.json|->");
  }
  // Resolve the private account credential before touching stdin. A
  // publishable-key-only setup must fail locally and never send answer data.
  const token = requireToken();
  const data = await loadResponseData(file);
  const res = await api(`/cli/forms/${encodeURIComponent(handle)}/test-response`, {
    method: "POST",
    token,
    body: JSON.stringify({ data }),
  });
  if (res.status === 401) die("Token invalid — run `fillo login` again.");
  if (res.status === 404) {
    try {
      JSON.parse(await res.text());
    } catch {
      die(
        "This Fillo server does not support `fillo test-response` yet. " +
          "Update the deployment, then retry.",
      );
    }
    die(`No form matches "${handle}" in this workspace. Run \`fillo list\` to see its forms.`);
  }
  const body = (await readJson(res)) as {
    id?: string;
    preview?: boolean;
    schema?: "staged" | "published";
    expiresAt?: string;
    errors?: Record<string, string>;
    error?: string;
    code?: string;
  };
  if (res.status === 422 && body.errors && typeof body.errors === "object") {
    console.error(`${failMark()} Test response failed server validation.`);
    for (const [field, message] of Object.entries(body.errors)) {
      console.error(`  ${terminalText(field)}: ${terminalText(message)}`);
    }
    process.exit(1);
  }
  if (!res.ok || !body.id || body.preview !== true) {
    die(body.error ?? `test response failed (${res.status}).`);
  }
  console.log(
    `\n  ${okMark()} Test response passed the ${bold(body.schema ?? "current")} schema  ${dim(body.id)}`,
  );
  console.log(
    `  ${dim("Preview only — excluded from responses, limits, delivery, and analytics; auto-deletes after 7 days.")}\n`,
  );
}

async function loadSchema(file: string, allowCode: boolean): Promise<unknown> {
  if (file === "-") {
    try {
      const chunks: Buffer[] = [];
      let bytes = 0;
      for await (const chunk of process.stdin) {
        const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
        bytes += buffer.byteLength;
        if (bytes > MAX_STDIN_SCHEMA_BYTES) {
          die("The schema on stdin is too large (maximum 1 MB).");
        }
        chunks.push(buffer);
      }
      const input = Buffer.concat(chunks).toString("utf8");
      if (!input.trim()) die("stdin is empty — pipe one JSON form schema to `fillo push -`.");
      const parsed = JSON.parse(input);
      if (parsed == null) die("stdin must contain a form schema.");
      return parsed;
    } catch (error) {
      die(`Couldn't read the schema from stdin: ${(error as Error).message}`);
    }
  }
  const abs = isAbsolute(file) ? file : resolve(process.cwd(), file);
  // A non-JSON schema is a code module: importing it RUNS the file. Don't do
  // that implicitly — an agent or teammate's form.mjs would get silent code
  // execution. JSON is safe and the default; modules need explicit opt-in.
  if (!abs.endsWith(".json") && !allowCode) {
    die(
      `${file} is a code module — pushing it executes the file. Re-run with ` +
        `--allow-code if you trust it, or push a .json schema instead.`,
    );
  }
  try {
    if (abs.endsWith(".json")) {
      const parsed = JSON.parse(readFileSync(abs, "utf8"));
      if (parsed == null) die(`${file} is empty — it must contain a form schema.`);
      return parsed;
    }
    const mod = (await import(pathToFileURL(abs).href)) as Record<string, unknown>;
    const schema = mod.default ?? mod.schema ?? mod.form ?? mod.forms ?? mod.MARKETING_FORMS;
    if (schema == null) {
      die(
        `${file} doesn't export a form schema — default-export it (or export ` +
          `\`schema\`/\`form\`/\`forms\`) and push again.`,
      );
    }
    return schema;
  } catch (e) {
    die(`Couldn't read ${file}: ${(e as Error).message}`);
  }
}

type PushItem = {
  handle?: string;
  baseRevision?: string;
  schema: unknown;
  theme?: unknown;
  storage?: "gdrive" | "box" | "s3" | "r2";
  purpose?: "file_request";
};

const PUSH_STORAGE_VALUES = new Set(["gdrive", "box", "s3", "r2"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toPushItems(value: unknown, handle?: string): PushItem[] {
  const values = Array.isArray(value) ? value : [value];
  if (values.length === 0) die("The schema file contains no forms to push.");
  return values.map((item, index) => {
    if (isRecord(item) && "schema" in item) {
      if (item.id !== undefined && typeof item.id !== "string")
        die(`Item ${index + 1} has an invalid form id.`);
      const ownHandle = typeof item.id === "string" ? item.id : undefined;
      if (
        item.baseRevision !== undefined &&
        (typeof item.baseRevision !== "string" || !/^[a-f0-9]{32}$/.test(item.baseRevision))
      ) {
        die(`Item ${index + 1} needs the baseRevision from a fresh pull.`);
      }
      if (item.baseRevision !== undefined && (!ownHandle || (handle && handle !== ownHandle))) {
        die(`Item ${index + 1} must be pushed to the same id it was pulled from.`);
      }
      if (item.storage !== undefined && !PUSH_STORAGE_VALUES.has(String(item.storage))) {
        die(`Item ${index + 1} has an unsupported storage destination.`);
      }
      if (item.purpose !== undefined && item.purpose !== "file_request") {
        die(`Item ${index + 1} has an unsupported form purpose.`);
      }
      return {
        handle: handle ?? ownHandle,
        baseRevision: item.baseRevision,
        schema: item.schema,
        theme: item.theme,
        ...(typeof item.storage === "string"
          ? { storage: item.storage as PushItem["storage"] }
          : {}),
        ...(item.purpose === "file_request" ? { purpose: item.purpose } : {}),
      };
    }
    if (values.length > 1 && !handle) {
      die(`Item ${index + 1} needs an id or --handle.`);
    }
    return { handle, schema: item };
  });
}

/**
 * Advisory, non-blocking heads-up lines from the server (dropped field
 * properties, a declared per-file size the storage lane will override). The
 * push still SUCCEEDED — these must be impossible to miss, so they print
 * un-dimmed with a bold marker rather than as a faint aside.
 */
function printNotices(notices: string[] | undefined) {
  if (!Array.isArray(notices)) return;
  for (const notice of notices) {
    if (typeof notice === "string" && notice.trim()) {
      console.log(`  ${bold("Note:")} ${terminalText(notice)}`);
    }
  }
}

function printPublishedLinks(form: { id: string; url: string; hostedUrl?: string | null }) {
  if (form.hostedUrl === null) console.log(`  Embed with form ID ${terminalText(form.id)}. Dashboard: ${terminalText(form.url)}`);
  else console.log(`  Hosted page: ${terminalText(form.hostedUrl ?? form.url)}`);
}

function printPushed(
  formId: string,
  url: string | undefined,
  updated: boolean,
  draft = false,
  storage: SyncPushResult = {},
) {
  const label = storage.staged
    ? "Staged changes for"
    : draft
      ? "Created draft"
      : updated
        ? "Updated"
        : "Created";
  console.log(`\n  ${okMark()} ${label} ${bold(formId)}`);
  if (draft || storage.staged) {
    // Terminal-native first: publishing is one command away, no dashboard trip.
    console.log(
      `  ${bold("Publish:")} fillo publish ${terminalText(formId)} --expected-fingerprint ${terminalText(storage.expectedFingerprint ?? "<reviewed fingerprint>")}`,
    );
  } else if (url) {
    if (storage.hostedUrl === null) console.log(`  Dashboard: ${terminalText(url)}`);
    else console.log(`  Hosted page: ${terminalText(storage.hostedUrl ?? url)}`);
  }
  // A draft with file fields but no ready destination carries the same storage
  // heads-up + settings deep-link the staged (sync) lane prints.
  if (storage.warning) console.log(`  ${dim(`Before publishing: ${storage.warning}`)}`);
  if (storage.warningUrl) console.log(`  Storage settings: ${terminalText(storage.warningUrl)}`);
  printNotices(storage.notices);
  console.log(`  Embed:  <FilloForm formId="${terminalText(formId)}" />\n`);
  console.log(`  Verify: [data-fillo-form-id="${terminalText(formId)}"] on the actual app route\n`);
}

type SyncPushResult = {
  hostedUrl?: string | null;
  formId?: string;
  slug?: string;
  status?: "draft" | "published";
  staged?: boolean;
  expectedFingerprint?: string;
  warning?: string;
  warningCode?: string;
  warningUrl?: string;
  /** Workspace-level pre-authoring uploads signal, forwarded from the server on
   *  the preview push lane. Absent on older servers / browser callers. */
  canPublishFileFields?: boolean;
  /** Advisory, non-blocking heads-up lines (dropped field properties, a
   *  declared per-file size the storage lane will override). */
  notices?: string[];
  error?: string;
  code?: string;
  syncError?: { code?: string; message?: string };
};

type PushResult = SyncPushResult & { url?: string; updated?: boolean };

function validPushResponse(value: unknown): value is PushResult {
  if (!isRecord(value)) return false;
  const strings = [
    "formId",
    "expectedFingerprint",
    "revisionId",
    "slug",
    "url",
    "warning",
    "warningCode",
    "warningUrl",
    "error",
    "code",
  ];
  const booleans = ["staged", "updated", "canPublishFileFields"];
  const sync = value.syncError;
  return (
    (value.hostedUrl == null || typeof value.hostedUrl === "string") &&
    strings.every((key) => value[key] === undefined || typeof value[key] === "string") &&
    booleans.every((key) => value[key] === undefined || typeof value[key] === "boolean") &&
    (value.status === undefined || value.status === "draft" || value.status === "published") &&
    (value.notices === undefined ||
      (Array.isArray(value.notices) &&
        value.notices.every((notice) => typeof notice === "string"))) &&
    (sync === undefined ||
      (isRecord(sync) &&
        ["code", "message"].every(
          (key) => sync[key] === undefined || typeof sync[key] === "string",
        )))
  );
}

function readSyncToken(): string | undefined {
  const raw = process.env[SYNC_TOKEN_ENV];
  if (raw === undefined) return undefined;
  const token = raw.trim();
  if (!token.startsWith("fsync_") || token.length < 16 || token.length > 512 || /\s/.test(token)) {
    die(`${SYNC_TOKEN_ENV} must contain a valid fsync_ token from Settings > Developers.`);
  }
  return token;
}

function requireStableHandle(item: PushItem): string {
  if (item.handle) return item.handle;
  die("Staging needs a stable form id. Add --handle <name> or an id beside schema in the input.");
}

function pushFailure(
  message: string,
  results?: unknown[],
  handle?: string,
  detail?: PushResult,
): never {
  const warningUrl = detail?.warningUrl;
  if (!results) die(message + (warningUrl ? ` Storage settings: ${warningUrl}` : ""));
  const error = terminalText(message);
  emitResult({
    ...detail,
    error,
    forms: results,
    failed: { ...(handle ? { handle } : {}), error, ...(warningUrl ? { warningUrl } : {}) },
  });
  emitProgress({ status: "error", error, ...(handle ? { handle } : {}) });
  process.exit(1);
}

async function pushRequest(
  path: string,
  init: RequestInit & { token?: string },
  results?: unknown[],
  handle?: string,
): Promise<{ res: Response; body: PushResult }> {
  try {
    const res = await api(path, init);
    const decoded: unknown = await readJson(res);
    if (!validPushResponse(decoded)) {
      throw new Error(
        "Fillo returned an invalid push response. Check the form's status before retrying.",
      );
    }
    return { res, body: decoded };
  } catch (error) {
    return pushFailure(
      error instanceof Error ? error.message : "Push request failed.",
      results,
      handle,
    );
  }
}

async function pushWithSync(items: PushItem[], token: string, results?: unknown[]) {
  for (const item of items) {
    const handle = requireStableHandle(item);
    const { res, body } = await pushRequest(
      "/forms/sync",
      {
        method: "POST",
        token,
        body: JSON.stringify({
          baseRevision: item.baseRevision,
          id: handle,
          schema: item.schema,
          theme: item.theme,
          ...(item.storage ? { storage: item.storage } : {}),
          ...(item.purpose ? { purpose: item.purpose } : {}),
        }),
      },
      results,
      item.handle,
    );
    if (!res.ok || body.syncError || !body.formId) {
      const message =
        res.status === 401
          ? `${SYNC_TOKEN_ENV} was rejected. Create a replacement in Settings > Developers.`
          : (body.syncError?.message ?? body.error ?? `Staging failed (${res.status}).`);
      pushFailure(message, results, item.handle, body);
    }
    if (results) {
      results.push({ ...body, staged: body.staged === true });
      emitProgress({
        status: "pushed",
        formId: body.formId,
        staged: body.staged === true,
        formStatus: body.status,
      });
    } else {
      printPushed(
        body.formId,
        body.url,
        true,
        body.status === "draft",
        body,
      );
    }
  }
}

async function push(file: string | undefined, flags: Flags) {
  if (!file) {
    die("Usage: fillo push <form.json|-> [--handle name] [--stage] [--allow-code]");
  }
  const cfg = readConfig();
  const stage = flags.stage === true || flags.draft === true;
  const syncToken = readSyncToken();

  // Resolve authorization before reading stdin or executing an opted-in code
  // module. A bad/misleading credential must fail without running the schema.
  if (syncToken && !stage) {
    die(`${SYNC_TOKEN_ENV} can only stage changes. Add --stage to this push.`);
  }
  const accountToken =
    !syncToken && cfg.token && cfg.activeContext !== "provisional" ? requireToken() : undefined;
  if (!syncToken && !accountToken) {
    die(
      cfg.activeContext === "provisional" || cfg.claimToken
        ? "Run `fillo claim` to connect this preview workspace before editing forms."
        : "Run `fillo login` to connect your account before editing forms.",
    );
  }

  const handle = typeof flags.handle === "string" ? flags.handle : undefined;
  const items = toPushItems(await loadSchema(file, flags["allow-code"] === true), handle);
  if (items.length > 1 && handle) die("--handle can only be used when pushing one form.");
  // Validate the whole local batch before performing its first write.
  const handles = new Set<string>();
  for (const item of items) {
    const validation = validateFormSchema(item.schema);
    if (!validation.ok)
      die(
        `Invalid schema for "${item.handle ?? "form"}" — ${validation.error ?? "schema is not valid"}`,
      );
    if (item.handle !== undefined && !/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(item.handle))
      die("Invalid handle — letters, digits, dashes (max 64 chars)");
    if (item.handle && handles.has(item.handle))
      die(`Duplicate form handle "${item.handle}" in the input.`);
    if (item.handle) handles.add(item.handle);
    if (
      item.purpose === "file_request" &&
      !allFields(validation.schema!).some((field) => field.kind === "file_upload")
    )
      die("A file request needs at least one File upload field before it can be published.");
    // Serialization is local work too: a code module can contain cycles or
    // BigInt, and a later oversize schema must not change an earlier form.
    try {
      const serializedSchema = JSON.stringify(item.schema);
      if (serializedSchema.length > 200_000)
        die(`Schema for "${item.handle ?? "form"}" is too large (maximum 200 KB).`);
      JSON.stringify(item.theme);
    } catch (error) {
      die(
        `Cannot serialize form "${item.handle ?? "form"}": ${error instanceof Error ? error.message : "invalid JSON value"}`,
      );
    }
    if (item.purpose === "file_request" && !item.storage)
      die("A file_request purpose requires an explicit storage destination.");
    if (syncToken) requireStableHandle(item);
  }

  // --json: per-form progress goes to stderr as it lands; the collected
  // results become the single final document on stdout.
  const results: unknown[] | undefined = jsonMode(flags) ? [] : undefined;

  if (syncToken) {
    await pushWithSync(items, syncToken, results);
    if (results) emitResult({ forms: results });
    return;
  }

  for (const item of items) {
    const { res, body } = await pushRequest(
      "/cli/forms",
      {
        method: "POST",
        token: accountToken,
        body: JSON.stringify({
          schema: item.schema,
          theme: item.theme,
          handle: item.handle,
          baseRevision: item.baseRevision,
          ...(item.storage ? { storage: item.storage } : {}),
          ...(item.purpose ? { purpose: item.purpose } : {}),
          publish: !stage,
        }),
      },
      results,
      item.handle,
    );
    if (!res.ok) {
      pushFailure(body.error ?? `push failed (${res.status}).`, results, item.handle, body);
    }
    if (!body.formId || (body.status !== "draft" && body.status !== "published") || typeof body.staged !== "boolean") {
      pushFailure("Fillo did not confirm the push outcome. Check the form's status before retrying.", results, item.handle, body);
    }
    const draft = body.status === "draft";
    if (results) {
      // `body` already carries the server's status/staged/accepting/
      // uploadsAvailable/canPublishFileFields envelope — forward it whole so
      // `--json` gets the full lifecycle in one round-trip.
      results.push(body);
      emitProgress({
        status: "pushed",
        formId: body.formId,
        ...(draft
          ? { draft: true }
          : body.staged
            ? { staged: true, published: false }
            : { published: true }),
      });
    } else {
      printPushed(body.formId, body.url, !!body.updated, draft, body);
    }
  }
  if (results) emitResult({ forms: results });
}

export const pushCommand: Command = {
  name: "push",
  flags: ["handle", "stage", "draft", "allow-code"],
  run: (args, flags) => push(args[0], flags),
  help: () =>
    console.log(
      "fillo push <file|-> [--handle name] [--stage] [--allow-code]\n" +
        "Create a form or push edits to its existing ID. To edit, use fillo pull first and keep id and baseRevision in the file. New forms publish for native embeds by default. Set schema.settings.hostedPage to true for a hosted link. Use --stage for a draft. A pre-existing draft requires review before publication.",
    ),
};

export const listCommand: Command = {
  name: "list",
  aliases: ["ls"],
  flags: [],
  run: (_args, flags) => list(flags),
};

export const statusCommand: Command = {
  name: "status",
  flags: [],
  run: (args, flags) => status(args[0], flags),
};

export const publishCommand: Command = {
  name: "publish",
  flags: ["allow-breaking", "expected-fingerprint"],
  run: (args, flags) => publish(args[0], flags),
  help: () =>
    console.log(
      "fillo publish <form> --expected-fingerprint <fingerprint> [--allow-breaking]\n" +
        "Review the complete draft with fillo pull <form> --json and publish its expectedFingerprint. Use --allow-breaking only for approved changes to fields with recorded answers.",
    ),
};

export const testResponseCommand: Command = {
  name: "test-response",
  flags: [],
  run: (args) => testResponse(args[0], args[1]),
};
