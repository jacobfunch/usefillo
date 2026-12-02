---
name: build-with-fillo
description: Create or edit a Fillo form, embed its published ID in a product, and verify responses, file uploads, or delivery. Use for hosted forms, @usefillo SDKs, and Fillo agent handoffs. Excludes contributing to the Fillo monorepo.
---

# Build with Fillo

Fillo stores the form. Your app renders its ID and supplies styles, custom controls, and submission context. New app forms collect responses without creating a Fillo-hosted public page.

1. Find the requested route and any existing form ID. Reuse that form and its project. An existing public form can be embedded immediately.
2. For edits, use a working authorized connection. If none is available, run `npx @usefillo/cli@latest whoami --json`. When login is needed, run `npx @usefillo/cli@latest login --headless` and give the user the project approval link. A supplied workspace handoff stays bound to its project.
3. Create the requested form or pull the existing editable revision. Keep its ID, base revision, field IDs, settings, and theme. Push the requested changes. A normal authorized push publishes directly. Use a draft only when requested. If `requiresReview` is returned, read the combined draft in the same interface. Publish its exact fingerprint if the request covers those changes. Ask only about edits outside the request. On conflict, pull and reconcile. [Commands and API requests](references/auth-and-lifecycle.md).
4. Verify the public form read reports `accepting: true` and `closed` is not `true`, then embed the returned `formId` on the requested route. New in-app forms use `settings.hostedPage: false`. Set it to `true` only when a public hosted page is requested; preserve an existing form's choice on edits. Return a public link only when `hostedUrl` is present. Deploy required custom controls before enabling their questions. [Framework examples](references/frameworks.md) · [Fields and UX](references/schema-and-ux.md).
5. Test the actual route at wide and narrow widths, including keyboard input and validation. When authorized to make a live test, submit fictional data and check the response and requested destination. For uploads, attach and open a test file. Report the working route and any remaining owner action.

Browser `context` records per-submission metadata. Use `initialData` for prefilled answers to declared fields, and verified identity when a rule depends on who is answering. Context appears in response details and CSV export. Webhooks and integrations exclude it. If the destination needs the value, prefill a declared hidden field and configure its mapping. Keep account tokens and signing secrets in trusted environments.

Use [operations](references/operations.md) for storage, destinations, delivery, response access, and branding. Use [troubleshooting](references/troubleshooting.md) for specific failures and [the documentation map](references/source-map.md) for a task outside these references.
