import { localCapability } from "../capabilities.js";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { laneFetch, noCredential, resolveLane } from "./lane.js";
import { apiErrorMessage } from "../http.js";
import { fail, ok } from "../result.js";

export function registerPublishForm(server: McpServer): void {
  server.registerTool(
    "fillo_publish_form",
    {
      title: localCapability("fillo_publish_form").title,
      description: localCapability("fillo_publish_form").description,
      inputSchema: {
        form: z
          .string()
          .trim()
          .min(1)
          .max(200)
          .describe("Form id, hosted slug, or stable push handle."),
        expectedFingerprint: z
          .string()
          .min(64)
          .max(64)
          .regex(/^[a-f0-9]{64}$/)
          .describe("The expectedFingerprint of the complete draft the user reviewed."),
        allowBreaking: z
          .boolean()
          .optional()
          .describe(
            "Acknowledge removing or re-typing fields that existing responses answered. Use true when the user authorized these field removals or type changes; otherwise ask for their decision.",
          ),
      },
      annotations: localCapability("fillo_publish_form").annotations,
    },
    async ({ form, expectedFingerprint, allowBreaking }) => {
      const lane = resolveLane();
      if (!lane) return noCredential("forms:publish");
      const res = await laneFetch(lane, {
        path: `/forms/${encodeURIComponent(form)}/publish`,
        method: "POST",
        body: { expectedFingerprint, allowBreaking },
      });
      if (!res.ok) {
        const warningUrl =
          typeof res.json?.warningUrl === "string" ? res.json.warningUrl : undefined;
        const breaking = res.json?.code === "breaking_changes";
        const message = apiErrorMessage(res, "Couldn't publish the form");
        return fail(
          message +
            (warningUrl ? ` Fix it here: ${warningUrl}` : "") +
            (breaking
              ? " Re-run fillo_publish_form with allowBreaking=true if the user authorized these field removals or type changes. Otherwise ask for their decision."
              : ""),
          {
            ...(typeof res.json?.code === "string" ? { code: res.json.code } : {}),
            ...(typeof res.json?.warningCode === "string"
              ? { warningCode: res.json.warningCode }
              : {}),
            ...(warningUrl ? { warningUrl } : {}),
            ...(Array.isArray(res.json?.breakingFields)
              ? { breakingFields: res.json.breakingFields }
              : {}),
          },
        );
      }

      const published = res.json?.form;
      if (
        !published ||
        typeof published !== "object" ||
        typeof published.id !== "string" ||
        typeof published.slug !== "string" ||
        published.status !== "published" ||
        typeof published.url !== "string" ||
        typeof res.json?.changed !== "boolean"
      ) {
        return fail(
          "Fillo returned an invalid publish response. Verify the result with fillo_get_form.",
        );
      }
      const changed = res.json.changed;
      const name = typeof published.name === "string" ? published.name : published.id;
      return ok(
        changed
          ? `Published "${name}" for native embeds.${published.hostedUrl === null ? "" : ` Hosted page: ${published.hostedUrl ?? published.url}.`}`
          : `Form "${name}" is already live with nothing staged.`,
        {
          formId: published.id,
          slug: published.slug,
          status: "published",
          changed,
          url: published.url,
          ...(published.hostedUrl !== undefined ? { hostedUrl: published.hostedUrl } : {}),
        },
      );
    },
  );
}
