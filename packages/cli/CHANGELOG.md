# @usefillo/cli

## 1.2.0

### Minor Changes

- e0368af: Create a separate workspace and its default project under your existing Fillo account with `fillo workspace create` or `fillo_create_workspace`. An ordinary owner login can connect to the new workspace from the terminal. Other logins get a targeted browser approval link or command.

## 1.1.0

### Patch Changes

- ad53bd7: Keep new app forms separate from hosted public pages. Agent setup enables collection by default without creating a public page, preserves existing forms' hosting choice, and reports a hosted URL only when one is enabled. Add the optional `settings.hostedPage` control and keep management links available for app-only forms.
- 9a3a3b9: Remove the obsolete code-sync policy tools and preview workspace creation from MCP and CLI capability discovery. Connect with `fillo login` to create forms. Existing previews can still use `fillo_claim_status` and `fillo claim`.

## 1.0.0

### Major Changes

- bd88ae2: Use one Fillo definition across the editor and agents. Embeds read the published form without writing schema changes. Agents authenticate with an account, pull the current revision, and publish the exact reviewed draft, with protection against stale updates and pre-existing unpublished changes.

  Browser definitions and publishable keys no longer create or update forms. Migrate authoring to an authorized Fillo connection and render the published form by ID. Existing registered, published forms keep resolving through the compatibility endpoint.

  Pass bounded app context separately from answers, render fully headless React forms by form ID, and recover from a changed live definition while preserving the respondent's answers. Existing code-defined embeds continue to resolve their published form; move ongoing question edits into Fillo.

  Connected agents can also read, edit and publish with scoped project API keys. Discarding a draft requires its current revision so stale requests cannot erase newer work.

## 0.30.3

### Patch Changes

- 3a8dc8d: Mark logo imports and delivery retries as open-world MCP tools because they access external image hosts or delivery destinations. Keep their existing authorization and confirmation behavior.
- c0c34d9: Keep the installed Build with Fillo skill stable during a task. Remove the mandatory startup download and reread of updated behavioral instructions; use the host's plugin updater or the CLI skill installer when the user requests a skill update.

## 0.30.2

### Patch Changes

- 7185bd3: Update the bundled Fillo skill to resume saved owner approvals without replaying actions, reuse ongoing publication permission for attachment updates, and optionally send product feedback.

## 0.30.1

### Patch Changes

- 516164c: Add `fillo_send_feedback` so connected agents can email product feedback to the Fillo team through hosted or local MCP. Feedback uses a fixed recipient, bounded input, and rate limits, and reports delivery failures without claiming success. Refresh the bundled capability catalogue with the new tool.

## 0.30.0

### Patch Changes

- b73950e: Honor authorization already given in the user's task when supplying confirmation flags. Update the shared tool catalogue and bundled agent skill for automatic actions and the 24-hour hosted MCP review window.

## 0.29.2

### Patch Changes

- 9224ac1: Document server signatures that bind respondent profile values. Legacy ID-only signatures continue to prove account identity, while unsigned profile values are discarded by Fillo's server.

## 0.29.1

### Patch Changes

- c22417f: Report staged revisions accurately, preserve shared CLI/MCP configuration, validate form batches before writing, and retain successful results after partial failures. Make bootstrap retries safe, export CSV files atomically with stream timeouts, protect browser login callbacks and Windows opening, and keep automatic updates and diagnostics safe for development and JSON automation. Normalize n8n credential origins consistently across request paths.

## 0.29.0

### Minor Changes

- 5f09e3a: Automatically run newer stable agent tooling from a private cache, with bounded
  version checks, offline fallback, an opt-out, and clean JSON/JSON-RPC streams.
  Refresh opted-in CLI-managed skills in the current project and user scope,
  including registered custom destinations, without rolling back a newer skill.

## 0.28.0

### Minor Changes

- 4a7e651: Add opt-in task toolsets and gradual MCP discovery while keeping the full catalogue as the default. Discovery activates tools under their original names and preserves existing authorization and confirmation checks. Add a shared capability contract, CLI command search and parser schemas, and answer/metadata selection for response reads.
- b0d6d80: Add dashboard-owned settings for including selected response answers in team email and choosing a respondent email field for Reply-To. Expose the notification settings in the CLI and describe them in MCP settings tools.

## 0.27.0

## 0.26.1

### Patch Changes

- 1f45b1c: `agent bootstrap` now names the handoff step for a fresh preview: once the form
  is live, run `npx @usefillo/cli@latest claim` in the background before handing
  over. `--json` carries it as `next.claim`. `fillo claim` now claims on the
  deployment that provisioned the preview (for example `agent bootstrap --api`),
  even when the shell points elsewhere. Setup errors show `--email <work-email>`
  instead of a sample address an agent could copy.
- 2c9075b: The bundled Build with Fillo skill explains what to do when Fillo's hosted MCP
  refuses a `fillo_push_form` because the owner edited the form in the dashboard
  since the agent's last push: pull the form, apply the change on top, and push
  again with `baseRevision`.

## 0.26.0

### Patch Changes

- 3807964: The bundled Build with Fillo skill now covers forms people open from their
  Fillo link: a custom `background` alone makes the whole page that one scheme,
  `theme.dark` adds a dark palette so the form follows light and dark, and a
  logo (`theme.logo`, optional `theme.dark.logo`) is an image id from
  `fillo logo <file-or-url>` or `fillo_import_logo`.
- fc4a376: `fillo settings` help now shows a valid `responseLimit` example
  (`{"by":"email","onRepeat":"update"}`; the previous browser/update example was
  rejected by the server). The bundled Build with Fillo skill explains when to
  use a verified-email limit for forms people return to through their Fillo link.

## 0.25.0

### Minor Changes

- 331c378: Add `fillo logo <file|https-url>`: upload a local PNG, JPEG, or WebP (up to 512 KB) or let Fillo download one, and print the image id to put in a form theme's `logo` or `dark.logo`.

## 0.24.1

### Patch Changes

- 4122664: Fillo no longer offers an Everything trial: Free includes every feature, and a
  workspace subscribes to Everything for more monthly responses or to hide the
  badge. `fillo billing` and `fillo branding` help no longer mention a trial, and
  `fillo billing` never offers one even when an older server reports it as
  available; a trial already running on an older server still reads back with
  its end date. The bundled Build with Fillo skill drops the trial too: an owner
  or admin subscribes in Settings → Billing & plan.

## 0.24.0

### Minor Changes

- 0eaedf8: Add `fillo billing`, a read-only report of the workspace's plan and this
  month's response usage for an owner or admin login: the plan and its next date
  (renewal, trial end, or cancellation), usage against the allowance with the
  reset date, earlier months, a failed-payment notice, the volume that fits when
  usage runs high, and the Settings → Billing & plan link. It never subscribes,
  starts a trial, or opens checkout; `--json` prints the server's result. The
  bundled Build with Fillo skill now describes Everything as paid billing with
  volume tiers and a one-time no-card trial that only a human starts, and
  `fillo branding` points at Settings → Billing & plan.

## 0.23.1

### Patch Changes

- 903f44a: Attach package version and canonical command/tool names to existing Fillo API
  requests so server-side usage diagnostics can distinguish CLI and local MCP
  operations. No arguments, command lines, answers, credentials, or tool results
  are added to telemetry, and no separate analytics requests are sent.

## 0.23.0

### Minor Changes

- 6b66be8: Everything the dashboard can do now works from the terminal.
  - **Form lifecycle:** `fillo pull` writes a form back out in the `fillo push`
    format; `unpublish`, `discard`, `duplicate`, `rename`, `versions`,
    `storage set`, and `storage folder` cover the rest. `fillo settings set` also
    accepts the presentation keys (`submitMode`, `submitLabel`, `successTitle`,
    `successMessage`, `redirectUrl`, `showProgress`) on dashboard-built forms.
  - **Destinations:** `fillo sheets`, `fillo notion`, and `fillo hubspot` turn a
    form's Google Sheets, Notion, or HubSpot destination on and off;
    `fillo slack enable|disable|status` does the same for Slack;
    `fillo connections` lists the workspace's provider accounts, switches which
    one a project uses, and removes one; `fillo discord rename` and
    `disconnect-server` complete Discord; `fillo notion connect` and
    `fillo hubspot connect` print an OAuth link and wait, like `fillo slack
connect`. `fillo webhooks add|set` takes `--auth none|bearer|x-api-key`; the
    secret comes from `FILLO_WEBHOOK_AUTH_SECRET` or a hidden prompt, never an
    argument.
  - **Responses and delivery:** `fillo responses list --held`, `responses
release` (loops until the held queue is empty), `responses delete`,
    `respondents list|delete`, `deliveries status|retry|redeliver`, `drafts`,
    and `insights`. `deliveries status` names a destination by connector or by
    host plus a short fingerprint rather than printing the target URL.
  - **Workspace:** `fillo workspace rename`, `project rename`, `members
role|remove`, `tokens list|revoke`, `sync-tokens create|list|revoke`,
    `developers policy|origins|identity`, and `mcp list|revoke`.

  One confirmation rule across all of it. Routine commands just run. Outward
  commands (publish, unpublish, release, enabling a destination, adding a
  webhook, invites, role changes, origins, code-sync policy, identity
  verification) print what will happen and, whenever an agent or a pipe is
  driving rather than a person at a terminal, refuse without a bare `--confirm`.
  Irreversible commands (deletes, removals, revocations, disabling identity
  verification) need the target typed back with `--confirm "<target>"`; `--yes`
  never substitutes. Minted secrets are shown once and never listed. The bundled
  Build with Fillo skill teaches agents to ask the person they work for before
  passing `--confirm`.

## 0.22.0

## 0.21.0

## 0.20.0

### Minor Changes

- 173a894: `fillo discord` goes bot-first: `connect` runs the one-consent server install (Fillo's bot + first channel), `enable --channel <channelId>` aims a form at any channel of a connected server (the server mints or reuses the webhook), and `status` lists connected servers with their ids. Re-running `enable` on an already-live form without `--channel` no longer silently re-points it (which also used to clear the Early signal window).

### Patch Changes

- 8d9bbd7: `agent bootstrap` without `--email` now tells the coding agent to ask the human for their real work email and re-run with `--email <their email>`, instead of teaching `you@company.com` as a copy-pasteable address. The bundled Build-with-Fillo skill requires the same ask-once step before first-time setup.
- 8d9bbd7: `fillo agent bootstrap` now tells agents to ask the human for a work email instead of modeling `you@company.com`, while keeping existing-account login guidance.
- 8d9bbd7: Forward an optional marketing `promptCopyId` on workspace provision (`--pc` in the CLI, `promptCopyId` on the MCP tool) so a copied landing prompt can be joined to the provisioned workspace.

## 0.19.0

### Minor Changes

- d90fb7e: New `fillo discord` command family: everything the dashboard offers for the Discord destination now works from the terminal. `discord connect` opens Discord's own channel picker in your signed-in browser and waits (and says so plainly when a deployment has no Discord app, pointing at the paste lane instead); `discord webhook` connects a channel webhook you paste — read from a hidden prompt or `FILLO_DISCORD_WEBHOOK_URL`, never from an argument, because the URL is the whole credential and arguments land in shell history and `ps` output; `discord status <form>` reports where a form posts, which fields it carries, and whether the project was re-pointed at another webhook; `discord enable <form>` turns it on and sets `--fields`, `--early-signal 5|10|25|off`, `--role <guildId>/<roleId>`, and `--auto-join`; `discord disable <form>` stops that form without disconnecting the workspace's webhook; `discord roles [guildId]` lists your servers, then one server's roles with whether Fillo can actually grant each.

  `--early-signal` and `--auto-join` widen what leaves Fillo — every answer into a channel, and adding people to a server — so setting either prints a one-line notice saying exactly what was agreed to (on stderr as a JSON line under `--json`, so stdout stays one document).

  Also new: `fillo tokens create-connector --tool zapier|n8n` mints the project-bound token a no-code connector authenticates with, printed once with the treat-as-secret warning and revocable from Settings → Connections.

### Patch Changes

- 1e6940a: Make code-form draft and staged previews state that responses are not live, link developers directly to the required Fillo publish step, and make server-confirmed publication a required agent completion check.

## 0.18.0

### Minor Changes

- 5abda93: New `fillo branding` command: print, hide (`off`), or restore (`on`) the workspace's "Powered by Fillo" badge over an authenticated CLI login — hiding requires the Everything plan, which stays a human-only selection in Settings. Plus an onboarding-feedback round for the build-with-fillo skill: first-time setups open with a three-line plan (including a permission-prompt heads-up); first-build verification is capped at one load plus one safe submit, with the full state matrix reserved for production-readiness; `fillo claim` now runs at handoff so a single inbox click claims the workspace and connects the terminal, and the already-claimed branch is documented as a plain login; the badge policy is taught (a paid-plan checkbox, `fillo branding off` when unlocked, headless never shows it, never hide it with CSS, no unprompted upsell); labels must not contain "(optional)" — the renderer appends its own marker. The dual-folder install notice now names the single-folder flags (`--agent`, `--dir`).
- 87926fb: Add project lifecycle commands to the CLI and local MCP server. Ordinary human-approved logins can list, create, and select isolated projects inside their billed workspace, while handoffs and remote grants remain pinned to their approved project.

  Clarify the core client contract so browser-safe publishable keys are described as project keys.

- f7517ed: Let CLI push payloads bind an exact Google Drive, Box, Amazon S3, or Cloudflare R2 destination, and teach the bundled Build with Fillo skill to create and verify standalone hosted file requests without adding an unnecessary host-app route.

### Patch Changes

- f7517ed: Forward the explicit `file_request` purpose from canonical push files so guided file-request setup and its upload invariant survive every dashboard and agent handoff.

## 0.16.1

### Patch Changes

- 96d5a78: Broaden npm keywords so the packages surface in registry search; repository
  metadata ships with this release. The linked release group carries the metadata
  out on the next publish — no code or public API changes.
- eded9fc: Add `repository` metadata pointing each public package at the source mirror
  github.com/jacobfunch/usefillo, so npm links the package page to its code. The
  five public packages (`@usefillo/core`, `@usefillo/react`, `@usefillo/dom`,
  `@usefillo/cli`, `@usefillo/mcp`) each carry a `repository.directory`; the
  linked release group carries the change out on the next publish.

## 0.16.0

### Minor Changes

- 26ab063: Surface the pre-authoring uploads signal and advisory push notices on the
  unclaimed-preview path so first-timers aren't locked out of the storage check.
  - `agent bootstrap` now reports `canPublishFileFields` (human line + `--json`),
    read straight from provisioning — no login required, where `whoami`/`storage
status` are unreachable until the workspace is claimed.
  - Preview `push --json` now carries a top-level `staged` boolean and
    `canPublishFileFields`, matching the authenticated lane.
  - `push` now prints (and forwards in `--json`) advisory `notices`: field
    properties the schema normalizer dropped (e.g. a `defaultValue` on a
    `select`, which has no default option yet) and any declared per-file
    `maxFileSizeMb` above what the workspace's current storage lane accepts (the
    effective cap wins). The push still succeeds.

## 0.15.0

### Minor Changes

- af56be3: `fillo agent bootstrap` and `fillo init` now resolve and echo the workspace they will use before doing any work — its name and whether it is NEW (just provisioned) or EXISTING (from a stored login). When a stored `fillo login` would attach the run to a real, connected workspace, bootstrap no longer silently provisions a throwaway preview beside it: it names that workspace in an unmissable line and points to `fillo logout` for an isolated preview instead, matching how `push` resolves credentials. New previews take their name from the repository/directory the CLI runs in (override with `--workspace-name <name>`) instead of a generic placeholder; the name is derived from the filesystem, never by spawning git.
- af56be3: Truthful go-live preflight for file uploads and push lifecycle.
  - `fillo whoami` and `fillo storage status` now report `canPublishFileFields`,
    a single pre-authoring "can I ship a file field right now?" boolean. It is
    `true` only when a default upload destination resolves for the workspace (an
    implicit pin, one connected durable provider, or the transit allowance with
    headroom), so it is honestly `false` when several providers are connected but
    none is chosen as the default — the case a per-form `uploadsAvailable: true`
    used to mask. The value appears on both the human output and `--json`.
  - `fillo push --json` now returns the full lifecycle for each form in one
    round-trip — `status`, `staged`, `accepting`, `uploadsAvailable`,
    `canPublishFileFields`, and any storage `warning`/`warningUrl` — instead of
    just `{ formId, slug, url }`, so a push no longer needs a follow-up `status`
    call. A one-off draft push also surfaces any storage warning in human output.
  - The bundled Build with Fillo skill tells agents to check `canPublishFileFields`
    before authoring a `file_upload` field rather than dropping optional
    attachments defensively, and documents the per-form vs. workspace distinction.

### Patch Changes

- af56be3: Bundled Build with Fillo skill: check storage readiness (`fillo storage status`/`whoami`) before choosing the schema instead of finding out at a blocked publish, so agents stop defensively dropping file fields. Document the real behavior at the 10-response preview cap (rejected outright, HTTP 403, never queued or silently dropped). Explain why `skill install` writes both `.agents/skills` and `.claude/skills` (cross-agent compatibility, not duplication) in the installer output, help text, and README.

## 0.14.1

### Patch Changes

- 2384792: Network failures now name the API host the CLI tried and why it was unreachable (ECONNREFUSED, DNS failure, timeout) instead of dying with Node's bare "fetch failed", and call out the FILLO_API/--api override when one is active. An empty or blank FILLO_API is treated as unset. Standalone `fillo agent bootstrap` now honors `--api`.

## 0.14.0

### Minor Changes

- 16b5c8d: `fillo agent bootstrap` now works without a browser handoff: run with no `--run`/`--token` and it provisions a workspace (the same email flow as `fillo init` — a TTY confirms your git identity, agents pass `--email`) and installs the Build with Fillo skill in one step. The `--run`/`--token` form remains the browser-watched variant. In agent mode without an email it prints an actionable next step instead of a bare usage error.
- 16b5c8d: `fillo login` now finishes in the browser with a loopback + PKCE handshake on the
  same machine: it opens the approval page, you click Connect, and the terminal
  catches its token on 127.0.0.1 with nothing to copy or type. The device-code flow
  (a short code you approve in any browser) stays as the automatic fallback for
  headless, CI, SSH, and agent sessions, and you can force it with `fillo login
--headless`. Claiming a workspace from the emailed link now connects the terminal
  that ran `fillo claim` as part of saving, so there is no separate code to match.
- 16b5c8d: Terminal-first workspace control: `keys` (create/list/revoke with read/agent/full
  presets, explicit danger scopes, 90-day default expiry, and plaintext shown once),
  `claim` (device-code and claim-email fusion that approves the terminal from the
  inbox and upgrades the stored config in place), `responses` (list/export/summary),
  `storage` (connect S3/R2 headless, or Drive/Box over a signed-in browser URL),
  `slack`, `webhooks` (list/add/set/remove with the signing secret shown once),
  `settings` (get/set), `members`/`invite`/`cancel-invite`, and guarded
  `delete form|workspace` (typed confirmation; `--confirm` for agents, `--yes` never
  skips). Adds a global `--json` mode and an automatic agent mode (non-TTY or
  `FILLO_AGENT=1`): no ANSI, no browser auto-open, and do-not-retry-login guidance.

### Patch Changes

- 16b5c8d: `fillo claim` now denies its device code when interrupted (Ctrl-C), so opening the claim link afterward shows "Save workspace" instead of offering to connect a terminal that is no longer listening.

## 0.12.1

### Patch Changes

- 0e8e288: Teach the installed Build with Fillo skill to install explicit latest SDK packages and verify the resolved registry version before inspecting their APIs.

## 0.12.0

### Patch Changes

- 54c7315: Keep upload progress, retry, and remove controls aligned across active, failed,
  and completed file rows. Require every active embed to resolve a real Fillo
  target, add explicit transportless `renderOnly` previews, expose the resolved
  form id for browser verification, and distinguish preview-disabled uploads
  from storage or connection failures.

## 0.10.0

### Minor Changes

- 9246bce: Agent-onboarding DX fixes. Core: `SyncFormResult` gains optional `warningCode`
  and `warningUrl` (dashboard deep-link when a form stays draft for missing
  storage) and exports `isLikelyDevEnv()` / `isBuildTimeDevEnv()` — the dev
  check now also treats local hostnames (localhost, `*.localhost`, loopback
  addresses) as development so standalone-script and local production builds
  behave like dev; mDNS `*.local` names stay production, since Bonjour makes
  them a real serving surface. React/DOM: a code-defined draft form now renders
  locally (with the dev notice, including a connect-storage link when the sync
  reports one) instead of showing "This form isn't live yet."; production hosts
  keep the fail-closed placeholder. The React dev check is SSR-safe: the server
  and hydration passes use the build-time signal only, then the first
  post-hydration render upgrades to the hostname-aware check without a
  hydration mismatch. CLI: new read-only `fillo status <formId|handle>` command
  (lifecycle status, live URL, storage warning + deep-link), `fillo list`
  prints each form's URL, `agent event --status` is validated locally, and sync
  output prints the storage settings link.
- 3abac4e: Add `fillo agent bootstrap` to install the Fillo skill, complete any required
  browser workspace approval, and connect a tracked coding-agent run with one
  command.
- fa773f5: Ship the first-render experience as one coordinated SDK release. Core adds
  developer-grade resolution errors plus optional server-truth
  `accepting`/`acceptingReason` fields. React and DOM gain cosmetic preview chrome,
  structured storage guidance, and a display-only blurred form beneath honest
  not-open/closed cards. The CLI adds guarded `fillo publish` for staged changes
  and `fillo test-response` for credentialed staged-schema validation whose
  short-lived preview rows never enter normal response, delivery, limit, or
  analytics paths.

### Patch Changes

- e3f143f: READMEs now open like a product SDK: a shared fillo.so banner, a centered
  Docs / Guides / Examples / Changelog link row, and npm version + license
  badges ahead of the pitch. No install or API changes.
- 2ae6254: READMEs slimmed to the quickstart shape: install, a first form, one
  differentiator per package, and links into the docs. Operational depth
  (CI sync tokens, stdin pushes, the raw sync endpoint, the agent progress
  protocol, styling minutiae) now lives only in the docs it links.

## 0.9.0

### Patch Changes

- 9672604: Install the redesigned Build with Fillo skill for shared Agent Skills hosts and
  Claude Code by default, with a safe `--dir` fallback for every other coding
  agent skill directory.

## 0.8.0

### Minor Changes

- 025ce57: Add a project-scoped installer for the provider-neutral Build with Fillo Agent
  Skill, with explicit Codex, Cursor, GitHub Copilot, Gemini CLI, and Claude Code
  targets, an explicit global option, and safe automatic updates for CLI-managed
  copies. Agent handoffs can also attach an existing logged-in workspace with
  `fillo agent connect --account`. New preview workspaces require
  `fillo init --email` and send their private workspace link directly to that
  inbox.
- c8dd79a: Add review-preserving `fillo push --stage`, stdin schema input, and
  `FILLO_SYNC_TOKEN` support for least-privilege server and CI staging. The legacy
  `--draft` flag aliases safe staging when a stable handle is present while its
  legacy no-handle form remains a new one-off draft. Sync authorization errors
  include actionable recovery without printing bearer tokens.

### Patch Changes

- c8dd79a: `fillo push` now validates a code-defined form's schema locally (with the same
  @usefillo/core validator the server uses) before syncing, so a malformed form
  fails instantly with a clear message instead of a server round-trip.
- 35a487f: Validate the canonical Agent Skill before copying it, require the published
  bundle to be complete and byte-identical, and verify the same invariant inside
  the npm tarball.
- be2abfa: Harden schema validation, conditional logic, resumed uploads, server-finalized resumable S3 multipart uploads, renderer lifecycle and accessibility, concurrent file handling, and CLI argument/config safety.

## 0.5.1

### Patch Changes

- 8850310: CLI reliability and DX fixes:
  - `fillo login` no longer crashes when no browser opener exists (headless/CI/WSL); the printed URL stays the working fallback.
  - Unknown commands exit non-zero (so a typo is detectable in scripts), and non-JSON/gateway error responses surface a clear message instead of an "Unexpected token <" parser error.
  - `logout` clears only the account token and preserves a provisioned publishable key (so an unclaimed workspace isn't orphaned); `login` merges rather than replacing the config.
  - Adds `--version`/`-v`, an `engines` (`node >=18`) field, and a clear error when a pushed module exports no recognizable form schema (instead of silently pushing `undefined`).
