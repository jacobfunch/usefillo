import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import {
  FilloError,
  createClient,
  isFilloError,
  normalizeFormSchema,
  publishedFallbackForInvalidDefinition,
  respondentErrorStringsFor,
  resolveStrings,
  syncCodeForm,
  type FilloAppearance,
  type FilloRendererStrings,
  type FilloClient,
  type FormSchema,
} from "@usefillo/core";
import { FilloAppearanceContext, FilloStringsContext } from "./appearance.js";
import { warnPreviewInProduction } from "./chrome.js";
import { useIsDevEnv } from "./FilloForm.js";
import { FilloChromeContext, FilloContext, FilloInstanceIdContext } from "./context.js";
import { useDraftFlush, useFilloController, type ControllerOptions } from "./controller.js";
import { usePublishedForm } from "./published.js";
import { verifyPublishedSchema, isCodeForm, useCodeFormSync, type CodeForm } from "./define.js";

/** What the hooks run on while a broken definition renders nothing. */
const UNAVAILABLE_SCHEMA: FormSchema = {
  version: 1,
  title: "",
  settings: {},
  pages: [
    { id: "unavailable", blocks: [{ id: "unavailable", kind: "hidden", label: "Unavailable" }] },
  ],
};

interface FilloProviderBaseProps
  extends Omit<ControllerOptions, "form" | "formId" | "client" | "skipValidation"> {
  /** Slot classes for FormField-rendered fields in your composed layout. */
  appearance?: FilloAppearance;
  /** Override any visitor-facing renderer string (for localized sites). */
  strings?: Partial<FilloRendererStrings>;
  /** Observe code-form sync/configuration failures. */
  onError?: (error: FilloError) => void;
  /** Custom unavailable state; receives the full actionable integration error. */
  renderError?: (error: FilloError) => ReactNode;
  /**
   * Apply the developer-chrome behavior on a surface Fillo doesn't detect as
   * local development (a tunnel, staging, a production smoke test): the code
   * form renders and gates like development and failed submits carry the real
   * error + code. COSMETIC ONLY — it never changes where submissions go or
   * whether they are accepted. Headless stays headless: the provider still
   * injects no layout (no badge or notices); the host owns all preview UI.
   */
  preview?: boolean;
  /**
   * Render a deliberately local preview. Submission, uploads, saved progress,
   * and code-form sync are disabled.
   */
  renderOnly?: boolean;
  /** @internal Backward-compatible builder/test preview. */
  skipValidation?: boolean;
  children: ReactNode;
}

type TargetedProviderProps = FilloProviderBaseProps & {
  form: FormSchema | CodeForm;
  formId: string;
  client?: FilloClient;
  renderOnly?: false;
  skipValidation?: false;
};

type PublishedProviderProps = FilloProviderBaseProps & {
  formId: string;
  form?: undefined;
  client?: FilloClient;
  renderOnly?: false;
  skipValidation?: false;
};

type CodeBackedProviderProps = FilloProviderBaseProps & {
  form: CodeForm;
  client: FilloClient;
  formId?: undefined;
  renderOnly?: false;
  skipValidation?: false;
};

type RenderOnlyProviderProps = FilloProviderBaseProps & {
  form: FormSchema | CodeForm;
  client?: FilloClient;
  formId?: string;
  renderOnly: true;
  skipValidation?: boolean;
};

type LegacyPreviewProviderProps = FilloProviderBaseProps & {
  form: FormSchema | CodeForm;
  client?: FilloClient;
  formId?: string;
  renderOnly?: boolean;
  skipValidation: true;
};

export type FilloProviderProps =
  | PublishedProviderProps
  | TargetedProviderProps
  | CodeBackedProviderProps
  | RenderOnlyProviderProps
  | LegacyPreviewProviderProps;

export function FilloProvider(props: FilloProviderProps) {
  const target = props.formId ?? (isCodeForm(props.form) ? props.form.id : undefined);
  return <Provider key={target} {...props} />;
}

function Provider({
  children,
  form,
  formId,
  client,
  appearance,
  strings,
  onError,
  renderError,
  preview,
  renderOnly,
  skipValidation,
  ...options
}: FilloProviderProps) {
  const localPreview = renderOnly === true || skipValidation === true;
  const activeClient = useMemo(
    () => (localPreview ? undefined : (client ?? (formId ? createClient() : undefined))),
    [client, formId, localPreview],
  );
  const activeFormId = localPreview ? undefined : formId;
  const hosted = !form && Boolean(activeFormId);
  const instanceId = useId().replace(/:/g, "");
  // Hydration-safe: build-time snapshot on the server/hydration pass, full
  // hostname-aware check after hydration. Gates every dev-vs-production branch
  // in this render.
  const devEnv = useIsDevEnv();
  // Same dev-chrome gate as <FilloForm>: `preview` forces the developer
  // behavior on off-localhost surfaces, cosmetic only.
  const devChrome = preview === true || devEnv;
  if (preview === true) warnPreviewInProduction();
  const codeForm = isCodeForm(form) ? form : null;
  const targetError = useMemo(
    () =>
      !formId && !localPreview && (!codeForm || !client)
        ? new FilloError(
            "This form has no Fillo target. Pass formId with the schema, use a defineForm() value with client, or set renderOnly for a non-submitting preview.",
            422,
            undefined,
            "form_target_required",
          )
        : null,
    [client, codeForm, formId, localPreview],
  );
  useEffect(() => {
    if (targetError) onError?.(targetError);
  }, [onError, targetError]);
  // A local definition Fillo can't render. Your markup is built for it, so
  // there's no published version to swap in: development throws with the
  // reason, production renders nothing and tells the workspace owner.
  const localDefinition = localPreview ? undefined : codeForm ? codeForm.schema : form;
  const localCheck = useMemo(
    () => (localDefinition ? normalizeFormSchema(localDefinition) : null),
    [localDefinition],
  );
  const invalidDefinition =
    localCheck && !localCheck.ok ? (localCheck.error ?? "invalid form definition") : null;
  useEffect(() => {
    if (!invalidDefinition) return;
    onError?.(
      new FilloError(
        `This form's definition is invalid: ${invalidDefinition}`,
        422,
        undefined,
        "invalid_form_definition",
      ),
    );
    if (!devChrome) {
      void publishedFallbackForInvalidDefinition(activeClient, {
        formId: activeFormId,
        handle: codeForm?.id,
        definition: localDefinition,
        reason: invalidDefinition,
      });
    }
    // Keyed on the reason: a new definition object with the same fault is the same report.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invalidDefinition, devChrome, activeClient, activeFormId]);
  const {
    formId: syncedFormId,
    canonical,
    definitionRevision: syncedDefinitionRevision,
    status: syncedStatus,
    challenge: syncedChallenge,
    error: syncError,
    syncing: codeFormSyncing,
    resolvedSchema,
    accepting: syncedAccepting,
    acceptingReason: syncedAcceptingReason,
    uploadsAvailable,
    uploadFileSizeLimitMb,
    warningCode,
    warningUrl,
  } = useCodeFormSync(invalidDefinition ? undefined : form, activeClient, onError, {
    allowUnsynced: Boolean(!activeClient || activeFormId || localPreview),
  });
  const { published, loadError: fetchFailure, refresh, storageSettingsUrl } = usePublishedForm(
    activeClient,
    activeFormId ?? syncedFormId ?? undefined,
    hosted,
    onError,
  );
  // Submit-time resync truth beats the mount snapshot for both independent
  // signals: upload availability and the owner-facing advisory.
  const [resyncWarning, setResyncWarning] = useState<{
    code?: string;
    url?: string;
    uploadsAvailable?: boolean;
    uploadFileSizeLimitMb?: number;
  } | null>(null);
  const rawSchema = invalidDefinition
    ? UNAVAILABLE_SCHEMA
    : codeForm
      ? resolvedSchema && (!devChrome || canonical)
        ? (canonical && published ? published.schema : resolvedSchema)
        : codeForm.schema
      : published?.schema ?? (form as FormSchema | undefined) ?? UNAVAILABLE_SCHEMA;
  // Re-normalize only when the schema reference changes (builders recreate the
  // object per keystroke, so identity is the content signal). Keyed on rawSchema
  // alone, mirroring FilloForm — the previous JSON.stringify "schemaKey" memo
  // was redundant with rawSchema already being in these deps (it re-ran on the
  // same references), so it just normalized the form twice per change.
  const normalized = useMemo(() => normalizeFormSchema(rawSchema), [rawSchema]);
  const renderFault =
    invalidDefinition || !normalized.ok
      ? new FilloError(
          `This form could not be rendered: ${invalidDefinition ?? normalized.error}`,
          422,
          undefined,
          "invalid_form_definition",
        )
      : null;
  if (renderFault && devChrome) throw renderFault;
  // Production keeps every hook running on an inert placeholder: no client, no
  // target, nothing that could start a session or submit.
  const inert = renderFault !== null || (hosted && (!published || Boolean(fetchFailure) || published.accepting === false || published.closed === true));
  const schema = normalized.ok ? normalized.schema! : UNAVAILABLE_SCHEMA;
  const resolveFormId = useMemo(
    () =>
      codeForm && activeClient?.key && !inert
        ? async () => {
            try {
              const result = await syncCodeForm(activeClient, codeForm, { bypassCache: true });
              setResyncWarning({
                code: result.warningCode,
                url: result.warningUrl,
                uploadsAvailable: result.uploadsAvailable,
                uploadFileSizeLimitMb: result.uploadFileSizeLimitMb,
              });
              verifyPublishedSchema(result, codeForm, schema);
              if (result.syncError) {
                const notice = new FilloError(
                  result.syncError.message,
                  403,
                  undefined,
                  result.syncError.code,
                );
                console.warn(
                  `[fillo] form sync needs attention (${notice.code}): ${notice.message}`,
                );
                onError?.(notice);
              }
              return result.formId;
            } catch (error: unknown) {
              const failure = isFilloError(error)
                ? error
                : new FilloError(error instanceof Error ? error.message : String(error), 0);
              console.warn(
                `[fillo] form sync failed${failure.code ? ` (${failure.code})` : ""}: ${failure.message}`,
              );
              onError?.(failure);
              throw failure;
            }
          }
        : undefined,
    [activeClient, codeForm, inert, onError, schema],
  );

  const resolvedStrings = resolveStrings(strings);
  const challenge = published ? published.challenge : (syncedChallenge ?? options.challenge);
  const api = useFilloController({
    ...options,
    challenge,
    challengeRequired: Boolean(challenge || options.challengeRequired),
    client: inert ? undefined : activeClient,
    form: schema,
    formId: inert ? undefined : (published?.id ?? syncedFormId ?? activeFormId ?? undefined),
    definitionRevision: published?.definitionRevision ?? syncedDefinitionRevision ?? options.definitionRevision,
    onDefinitionChanged: activeFormId || canonical ? refresh : options.onDefinitionChanged,
    skipValidation: localPreview,
    resolveFormId,
    // Dev chrome (preview or dev env) surfaces the developer-grade resolution
    // failure (message + code); an explicit option wins.
    verboseResolutionErrors: options.verboseResolutionErrors ?? devChrome,
    respondentErrorStrings: respondentErrorStringsFor(resolvedStrings),
    // Headless = your markup, no Fillo-rendered layout. Free like every embed
    // method; recorded per response so usage stays measurable.
    surface: "headless",
  });
  // Saved-progress forms flush on tab hide/close even in fully custom
  // layouts — the host reads api.resumedDraft/resetDraft to render its own
  // resume affordance.
  useDraftFlush(api, !localPreview && !inert);
  // Sync/dev-chrome state for built-in fields composed inside. File controls
  // use only uploadsAvailable; warning metadata remains owner-facing chrome.
  const freshWarningCode = resyncWarning ? resyncWarning.code : warningCode;
  const freshWarningUrl = (resyncWarning ? resyncWarning.url : warningUrl) ?? (devChrome ? storageSettingsUrl : undefined);
  const freshUploadsAvailable = published?.uploadsAvailable ?? (resyncWarning ? resyncWarning.uploadsAvailable : uploadsAvailable);
  const freshUploadFileSizeLimitMb = resyncWarning
    ? resyncWarning.uploadFileSizeLimitMb
    : (published?.uploadFileSizeLimitMb ?? uploadFileSizeLimitMb);
  const chromeValue = useMemo(
    () => ({
      devChrome,
      renderOnly: localPreview,
      uploadsAvailable: freshUploadsAvailable,
      uploadFileSizeLimitMb: freshUploadFileSizeLimitMb,
      warningCode: freshWarningCode,
      warningUrl: freshWarningUrl,
      onError,
    }),
    [
      devChrome,
      localPreview,
      freshUploadsAvailable,
      freshUploadFileSizeLimitMb,
      freshWarningCode,
      freshWarningUrl,
      onError,
    ],
  );
  if (targetError) {
    if (renderError) return <>{renderError(targetError)}</>;
    throw targetError;
  }
  if (fetchFailure) return renderError ? <>{renderError(fetchFailure)}</> : null;
  if (hosted && !published) return null;
  if (published?.accepting === false || published?.closed) {
    const failure = new FilloError("This form is no longer accepting responses.", 403, undefined, "form_not_accepting");
    return renderError ? <>{renderError(failure)}</> : null;
  }
  if (renderFault) return renderError ? <>{renderError(renderFault)}</> : null;
  const canonicalSyncError = syncError && !localPreview ? syncError : null;
  if (canonicalSyncError && renderError) return <>{renderError(canonicalSyncError)}</>;
  if (canonicalSyncError && !devChrome) return null;
  if (codeFormSyncing && !localPreview && !devChrome) return null;
  const notPublished = Boolean(codeForm) && syncedStatus === "draft" && !localPreview;
  const notAccepting =
    Boolean(codeForm) && syncedStatus === "published" && syncedAccepting === false && !localPreview;
  if ((notPublished || notAccepting) && !devChrome) {
    const error = notPublished
      ? new FilloError("This form isn't published yet.", 403, undefined, "form_not_published")
      : new FilloError(
          "This form is no longer accepting responses.",
          403,
          undefined,
          syncedAcceptingReason ?? "form_not_accepting",
        );
    return renderError ? <>{renderError(error)}</> : null;
  }
  return (
    <FilloContext.Provider value={api}>
      <FilloChromeContext.Provider value={chromeValue}>
        <FilloStringsContext.Provider value={resolvedStrings}>
          <FilloAppearanceContext.Provider value={appearance}>
            <FilloInstanceIdContext.Provider value={instanceId}>
              {children}
            </FilloInstanceIdContext.Provider>
          </FilloAppearanceContext.Provider>
        </FilloStringsContext.Provider>
      </FilloChromeContext.Provider>
    </FilloContext.Provider>
  );
}
