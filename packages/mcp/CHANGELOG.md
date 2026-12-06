# @usefillo/mcp

## 2.1.0

### Minor Changes

- e0368af: Create a separate workspace and its default project under your existing Fillo account with `fillo workspace create` or `fillo_create_workspace`. An ordinary owner login can connect to the new workspace from the terminal. Other logins get a targeted browser approval link or command.

## 2.0.0

### Major Changes

- 9a3a3b9: Remove the obsolete code-sync policy tools and preview workspace creation from MCP and CLI capability discovery. Connect with `fillo login` to create forms. Existing previews can still use `fillo_claim_status` and `fillo claim`.

### Patch Changes

- ad53bd7: Keep new app forms separate from hosted public pages. Agent setup enables collection by default without creating a public page, preserves existing forms' hosting choice, and reports a hosted URL only when one is enabled. Add the optional `settings.hostedPage` control and keep management links available for app-only forms.

## 1.0.0

### Major Changes

- bd88ae2: Use one Fillo definition across the editor and agents. Embeds read the published form without writing schema changes. Agents authenticate with an account, pull the current revision, and publish the exact reviewed draft, with protection against stale updates and pre-existing unpublished changes.

  Browser definitions and publishable keys no longer create or update forms. Migrate authoring to an authorized Fillo connection and render the published form by ID. Existing registered, published forms keep resolving through the compatibility endpoint.

  Pass bounded app context separately from answers, render fully headless React forms by form ID, and recover from a changed live definition while preserving the respondent's answers. Existing code-defined embeds continue to resolve their published form; move ongoing question edits into Fillo.

  Connected agents can also read, edit and publish with scoped project API keys. Discarding a draft requires its current revision so stale requests cannot erase newer work.

## 0.12.1

### Patch Changes

- 3a8dc8d: Mark logo imports and delivery retries as open-world MCP tools because they access external image hosts or delivery destinations. Keep their existing authorization and confirmation behavior.

## 0.12.0

### Minor Changes

- 516164c: Add `fillo_send_feedback` so connected agents can email product feedback to the Fillo team through hosted or local MCP. Feedback uses a fixed recipient, bounded input, and rate limits, and reports delivery failures without claiming success. Refresh the bundled capability catalogue with the new tool.

## 0.11.3

### Patch Changes

- b73950e: Honor authorization already given in the user's task when supplying confirmation flags. Update the shared tool catalogue and bundled agent skill for automatic actions and the 24-hour hosted MCP review window.

## 0.11.2

### Patch Changes

- 9224ac1: Update the MCP SDK to include its OAuth authorization-server trust fix.

## 0.11.1

### Patch Changes

- c22417f: Report staged revisions accurately, preserve shared CLI/MCP configuration, validate form batches before writing, and retain successful results after partial failures. Make bootstrap retries safe, export CSV files atomically with stream timeouts, protect browser login callbacks and Windows opening, and keep automatic updates and diagnostics safe for development and JSON automation. Normalize n8n credential origins consistently across request paths.

## 0.11.0

### Minor Changes

- 5f09e3a: Automatically run newer stable agent tooling from a private cache, with bounded
  version checks, offline fallback, an opt-out, and clean JSON/JSON-RPC streams.
  Refresh opted-in CLI-managed skills in the current project and user scope,
  including registered custom destinations, without rolling back a newer skill.

## 0.10.0

### Minor Changes

- 4a7e651: Add opt-in task toolsets and gradual MCP discovery while keeping the full catalogue as the default. Discovery activates tools under their original names and preserves existing authorization and confirmation checks. Add a shared capability contract, CLI command search and parser schemas, and answer/metadata selection for response reads.

### Patch Changes

- b0d6d80: Add dashboard-owned settings for including selected response answers in team email and choosing a respondent email field for Reply-To. Expose the notification settings in the CLI and describe them in MCP settings tools.

## 0.9.0

### Minor Changes

- 331c378: Add `fillo_import_logo`: download a PNG, JPEG, or WebP from a public https URL into the workspace and get back an image id for a form theme's `logo` or `dark.logo`. The `fillo_push_form` theme description now documents `logo` and the `dark` palette.

## 0.8.2

### Patch Changes

- 4122664: `fillo_get_billing` no longer describes a trial, because Fillo no longer offers
  one: the tool reports Free, complimentary, or an Everything volume, and an
  owner or admin subscribes in Settings → Billing & plan. A trial already running
  on an older server still reads back with its end date.

## 0.8.1

### Patch Changes

- ca57618: Every tool now repeats its human-readable title inside its annotations, as connector directories such as Claude's require alongside the read-only and destructive hints.

## 0.8.0

### Minor Changes

- 0eaedf8: Add `fillo_get_billing`, a read-only report of the workspace's plan and this
  month's response usage: Free, trial, complimentary, or an Everything volume
  with its billing period and next date, the count against the allowance, earlier
  months, and the Settings → Billing & plan link. It needs a login token, answers
  to the same name as its twin on Fillo's hosted MCP server, and never
  subscribes, changes the plan, starts a trial, or opens checkout — an owner or
  admin does that in Settings.

## 0.7.1

### Patch Changes

- 903f44a: Attach package version and canonical command/tool names to existing Fillo API
  requests so server-side usage diagnostics can distinguish CLI and local MCP
  operations. No arguments, command lines, answers, credentials, or tool results
  are added to telemetry, and no separate analytics requests are sent.

## 0.7.0

### Minor Changes

- 6b66be8: Run the whole workspace from your coding agent. Sixty-two new tools cover what
  the dashboard covers: a form's lifecycle, its destinations, held responses,
  delivery repair, drafts, insights, webhooks, members, credentials, embed
  origins, and identity verification. Every one answers to the same name as its
  twin on Fillo's hosted MCP server, so an agent that learned one can drive the
  other. Each calls the route the Fillo CLI calls: your login token when you have
  one, a scoped `fsk_` key otherwise, and that key is bound to its deployment.

  Outward actions take `confirm: true` after you ask a person; irreversible ones
  take the target typed back exactly. Adding a webhook counts as outward. Upload
  destinations and Drive folders ride `storage:manage`; `fillo_form_insights`
  needs `responses:read` as well as `forms:read` because its breakdowns quote
  answers; `fillo_update_settings` needs `forms:write` on top of `settings:manage`
  for the six keys that live in the form's schema. `fillo_delivery_status` names a
  destination rather than returning a webhook's target URL, `fillo_delete_response`
  needs a login token, and `fillo_delete_respondent` returns its receipt in the
  untrusted envelope.

## 0.6.0

### Minor Changes

- 292105d: Add read-only product form library search and exact schema retrieval, including source attribution, suitability guidance, setup requirements, and measurement caveats. Catalog content is fetched from Fillo's live public endpoint; existing setup and publishing permissions are unchanged.

## 0.5.1

### Patch Changes

- 8d9bbd7: Forward an optional marketing `promptCopyId` on workspace provision (`--pc` in the CLI, `promptCopyId` on the MCP tool) so a copied landing prompt can be joined to the provisioned workspace.

## 0.5.0

### Minor Changes

- 1e6940a: Make `fillo_push_form` publish regular forms by default, add an explicit `publish: false` review mode for login-token workflows, and mark the tool's public-write behavior honestly for MCP clients.

## 0.4.0

### Minor Changes

- f7517ed: Add `fillo_publish_form` so token-authenticated agents can complete a reviewed draft or staged form, including actionable storage setup and breaking-change guidance. Preserve file-request purpose and exact storage during pushes, and report setup drafts and storage warnings truthfully.
- 87926fb: Add project lifecycle commands to the CLI and local MCP server. Ordinary human-approved logins can list, create, and select isolated projects inside their billed workspace, while handoffs and remote grants remain pinned to their approved project.

  Clarify the core client contract so browser-safe publishable keys are described as project keys.

## 0.3.1

### Patch Changes

- 96d5a78: Broaden npm keywords and add the top-level `mcpName`
  (`io.github.jacobfunch/usefillo`) so `@usefillo/mcp` surfaces in registry search
  and passes the official MCP Registry's npm-ownership validation. Metadata only —
  no code or public API changes.

## 0.3.0

### Minor Changes

- 16b5c8d: Wrap response tool payloads (`fillo_list_responses`, `fillo_get_response`) in an
  `{ untrusted, note, data }` envelope so models treat respondent-provided answers as
  data, not instructions, and add a `fillo_response_summary` tool that aggregates
  totals, per-field answer rates, and choice distributions with a recent sample.

### Patch Changes

- 1e655a5: Sharpen three MCP tool descriptions so coding agents select the right tool on the
  first pass: disambiguate `fillo_docs` vs `fillo_search_examples` (prose docs vs an
  adaptable form schema + code) and point `fillo_whoami` to `fillo_claim_status` for
  the claim deadline. Wording only — no change to tool names, input schemas, auth,
  or behavior.

## 0.2.1

### Patch Changes

- e3f143f: README now opens like a product SDK: the shared fillo.so banner, a centered
  Docs / Guides / Agents / Changelog link row, and npm version + license badges
  ahead of the pitch. No install or API changes.

## 0.2.0

### Minor Changes

- a26f9e0: Initial release of `@usefillo/mcp`, the Fillo MCP server. Install it with
  `claude mcp add fillo -- npx -y @usefillo/mcp` (or point any stdio MCP client at
  `npx -y @usefillo/mcp`) to give a coding agent the full Fillo loop from inside
  its session: provision an unclaimed preview workspace, scaffold and publish a
  form, read docs and examples, check the claim deadline, and query responses.

  The server is a thin client over Fillo's public HTTP API — it never touches the
  database and imports no app code, so workspace scoping, rate limits, and schema
  validation stay server-side. It authenticates with the same credentials a human
  already has: `~/.fillo/config.json` (written by `@usefillo/cli`) or the
  `FILLO_TOKEN` / `FILLO_PK` / `FILLO_API_KEY` environment variables, with
  `FILLO_API` overriding the origin. Ten read/scaffold tools, no destructive ones.
  Response tools require an `fsk_` workspace API key and therefore a claimed
  workspace.
