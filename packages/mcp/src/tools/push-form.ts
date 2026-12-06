import { localCapability } from "../capabilities.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { resolveProvision } from "../config.js";
import { apiErrorMessage } from "../http.js";
import { laneFetch, noCredential, resolveLane } from "./lane.js";
import { fail, ok } from "../result.js";

export function registerPushForm(server: McpServer): void {
  server.registerTool(
    "fillo_push_form",
    {
      title: localCapability("fillo_push_form").title,
      description: localCapability("fillo_push_form").description,
      inputSchema: {
        handle: z.string().describe("Existing form ID or a stable handle for a new form."),
        baseRevision: z
          .string()
          .regex(/^[a-f0-9]{32}$/)
          .optional()
          .describe(
            "The revisionId from fillo_pull_form. Required when updating an existing form.",
          ),
        allowBreaking: z
          .boolean()
          .optional()
          .describe(
            "Set true only when the user authorized field removals or type changes affecting recorded answers.",
          ),
        schema: z
          .record(z.string(), z.unknown())
          .describe("FormSchema with title, pages, and settings. Set settings.hostedPage=true for a public Fillo page. New forms otherwise use native embeds."),
        theme: z
          .record(z.string(), z.unknown())
          .optional()
          .describe(
            "Optional theme: colorScheme, primary, background, text, radius, fontFamily, logo " +
              '(an image id from fillo_import_logo), and dark ({ primary, background, text, logo }) — the dark-mode palette used when colorScheme is omitted or "auto". ' +
              "A custom background without dark colors keeps the form in that one scheme; give both palettes to follow light and dark.",
          ),
        storage: z
          .enum(["gdrive", "box", "s3", "r2"])
          .optional()
          .describe("Optional exact storage destination. Required with purpose=file_request."),
        purpose: z
          .literal("file_request")
          .optional()
          .describe("Preserve the file-request upload invariant and setup journey."),
        publish: z
          .boolean()
          .optional()
          .describe(
            "Publish after writing (default true). Set false to stage a draft.",
          ),
      },
      annotations: localCapability("fillo_push_form").annotations,
    },
    async ({ handle, baseRevision, schema, theme, storage, purpose, publish, allowBreaking }) => {
      const lane = resolveLane();
      if (!lane) {
        return resolveProvision()
          ? fail("Run `npx @usefillo/cli claim` to connect this preview workspace before editing forms.")
          : noCredential(publish === false ? "forms:write" : "forms:write and forms:publish");
      }
      const res = await laneFetch(lane, {
        path: "/forms",
        method: "POST",
        body: {
          handle,
          baseRevision,
          allowBreaking,
          schema,
          theme,
          ...(storage ? { storage } : {}),
          ...(purpose ? { purpose } : {}),
          publish: publish !== false,
        },
      });
      if (!res.ok) {
        const warning = typeof res.json?.warning === "string" ? res.json.warning : undefined;
        const warningUrl =
          typeof res.json?.warningUrl === "string" ? res.json.warningUrl : undefined;
        const message = apiErrorMessage(res, "Couldn't push the form");
        return fail(message + (warningUrl ? ` Fix storage here: ${warningUrl}` : ""), {
          ...(typeof res.json?.code === "string" ? { code: res.json.code } : {}),
          ...(typeof res.json?.currentRevision === "string"
            ? { currentRevision: res.json.currentRevision }
            : {}),
          ...(warning ? { warning } : {}),
          ...(warningUrl ? { warningUrl } : {}),
        });
      }
      if (
        typeof res.json?.formId !== "string" ||
        (res.json.status !== "draft" && res.json.status !== "published") ||
        typeof res.json.staged !== "boolean"
      ) {
        return fail(
          "Fillo returned an invalid push response. Verify the result with fillo_list_forms.",
        );
      }
      const { formId, slug, url, updated, warning, warningUrl } = res.json;
      const status = res.json.status;
      const staged = res.json.staged;
      const hostedUrl = res.json.hostedUrl === undefined
        ? (status === "published" && !staged ? url : undefined)
        : res.json.hostedUrl;
      const live = status === "published" && !staged;
      const warningText =
        (typeof warning === "string" && warning ? ` Note: ${warning}` : "") +
        (typeof warningUrl === "string" && warningUrl ? ` Storage settings: ${warningUrl}.` : "");
      return ok(
        staged
          ? `Staged changes to form "${formId}" for review. Review the complete draft and use fillo_publish_form with its expectedFingerprint after approval.` +
              warningText
          : status === "published"
            ? `${updated ? "Updated" : "Published"} form "${formId}"${hostedUrl ? `, hosted at ${hostedUrl}` : ""}. ` +
              `Embed it with <FilloForm formId="${formId}" />.` +
              warningText
            : publish === false && !warning
              ? `Saved form "${formId}" as a private review draft. Use fillo_publish_form when it is ready.`
              : `Saved form "${formId}" as a draft for storage setup and final preview. ` +
                `Use fillo_publish_form after review.` +
                warningText,
        {
          mode: "token",
          formId,
          slug,
          url: live ? url : undefined,
          ...(hostedUrl !== undefined ? { hostedUrl } : {}),
          ...(typeof res.json.accepting === "boolean" ? { accepting: res.json.accepting } : {}),
          status,
          staged,
          updated: !!updated,
          revisionId: res.json.revisionId,
          expectedFingerprint: res.json.expectedFingerprint,
          requiresReview: res.json.requiresReview === true,
          ...(typeof res.json.warningCode === "string"
            ? { warningCode: res.json.warningCode }
            : {}),
          ...(typeof warning === "string" ? { warning } : {}),
          ...(typeof warningUrl === "string" ? { warningUrl } : {}),
        },
      );
    },
  );
}
