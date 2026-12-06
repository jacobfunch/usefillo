# @usefillo/react

## 1.2.0

### Patch Changes

- @usefillo/core@1.2.0

## 1.1.0

### Patch Changes

- Updated dependencies [ad53bd7]
  - @usefillo/core@1.1.0

## 1.0.0

### Major Changes

- bd88ae2: Use one Fillo definition across the editor and agents. Embeds read the published form without writing schema changes. Agents authenticate with an account, pull the current revision, and publish the exact reviewed draft, with protection against stale updates and pre-existing unpublished changes.

  Browser definitions and publishable keys no longer create or update forms. Migrate authoring to an authorized Fillo connection and render the published form by ID. Existing registered, published forms keep resolving through the compatibility endpoint.

  Pass bounded app context separately from answers, render fully headless React forms by form ID, and recover from a changed live definition while preserving the respondent's answers. Existing code-defined embeds continue to resolve their published form; move ongoing question edits into Fillo.

  Connected agents can also read, edit and publish with scoped project API keys. Discarding a draft requires its current revision so stale requests cannot erase newer work.

### Patch Changes

- Updated dependencies [bd88ae2]
  - @usefillo/core@1.0.0

## 0.30.3

### Patch Changes

- @usefillo/core@0.30.3

## 0.30.2

### Patch Changes

- @usefillo/core@0.30.2

## 0.30.1

### Patch Changes

- @usefillo/core@0.30.1

## 0.30.0

### Patch Changes

- 9280cc6: Keep field labels visible when older forms contain blank labels, using the placeholder or an untitled fallback. Add a shared publication check for blank visible-field labels, including questions inside repeating groups, without changing draft editing or required-answer settings.
- Updated dependencies [b8c9053]
- Updated dependencies [9280cc6]
  - @usefillo/core@0.30.0

## 0.29.2

### Patch Changes

- Updated dependencies [9224ac1]
  - @usefillo/core@0.29.2

## 0.29.1

### Patch Changes

- c22417f: Validate repeating-group children during page navigation and bring submission errors back to their page. Preserve drafts safely across reset, submit, context changes, and unmount; isolate draft pointers and late submissions across forms and identified respondents; recover when browser storage or resume links fail. Support challenges resolved after mount and retry Box uploads while their committed parts are still processing.

  Keep queued saved-progress writes on unmount or transport changes and retain them after rejected submissions. Scope pending submissions to their original target. Switching between two known respondents starts a separate fill; anonymous drafts and legacy browser refs remain compatible. Identity-tagged drafts wait for their matching respondent, including after sign-out/remount. Same-fill late identification or hash refresh preserves pending submission results; distinct fills receive distinct receipt keys.

  Reset no longer restores a previous respondent's initial prefill after sign-out or a person switch; ordinary and same-fill resets retain their original defaults.

  Person changes preserve current URL prefill, date defaults, and calculations before rechecking browser response limits. Transport-only client or target updates retain completed submission state and the same-fill receipt key while fencing departed requests.

- Updated dependencies [c22417f]
  - @usefillo/core@0.29.1

## 0.29.0

### Patch Changes

- @usefillo/core@0.29.0

## 0.28.0

### Patch Changes

- Updated dependencies [b0d6d80]
  - @usefillo/core@0.28.0

## 0.27.0

### Minor Changes

- 37a4384: A form whose own definition can't render (the same field id twice, say) no
  longer breaks the page. In development the reason is shown on the page and in
  the console. In production `<FilloForm>` and `renderForm` show the version
  published on Fillo instead, or nothing when none is published, and
  `<FilloProvider>` renders nothing instead of throwing. The SDK reports the
  fault to Fillo, which tells the workspace owner on the form's Overview and by
  email, at most once a day. New `client.reportInvalidDefinition()` backs this;
  the renderers call it for you.

### Patch Changes

- Updated dependencies [37a4384]
  - @usefillo/core@0.27.0

## 0.26.1

### Patch Changes

- @usefillo/core@0.26.1

## 0.26.0

### Minor Changes

- fc4a376: A date field can start on today: `defaultToday: true`. The date is the
  respondent's own, set by their device right after the form loads (never on the
  server, so there's no hydration mismatch), and they can change it. A
  `?<field id>=YYYY-MM-DD` link or existing answer still wins. The React and DOM
  renderers pick it up through the shared controller; `<Fillo.Date defaultToday />`
  works in code-defined forms. Dates inside a repeating group start blank.

### Patch Changes

- Updated dependencies [fc4a376]
- Updated dependencies [fc4a376]
  - @usefillo/core@0.26.0

## 0.25.0

### Minor Changes

- 331c378: Themes can now carry separate light and dark colors. Add `dark: { primary, background, text }` to a theme whose `colorScheme` is omitted or `"auto"`, and the form switches palettes with the host page or the visitor's device; the top-level colors become the light palette. A custom accent now gets readable button text automatically, so a dark accent in dark mode no longer renders dark text on a dark button. Themes also accept `logo` (and `dark.logo`), the id of an image uploaded to the workspace, which Fillo-hosted pages show above the form. Both renderers share the new `resolveThemeDom` from core.

### Patch Changes

- 331c378: Make repeating-group controls easier to read and use. Each entry's "Item 1 of 2" caption now sits below the group's label in the visual hierarchy, Remove is a clearly visible 32px icon button with a hover state, and Add is a tinted button with a plus icon, so it no longer looks like another input.
- 331c378: Text fields, selects, and phone inputs now have outlines you can find on a white page. They use a new stylesheet token, `--fillo-control-border`, which mixes the text and field colors, so it follows any palette and gives about 3:1 contrast with typical dark text (WCAG 1.4.11). The old light gray was about 1.2:1 on white. Option rows, cards, and dividers keep the lighter `--fillo-border`. Override `--fillo-control-border` in your CSS to tune it.
- Updated dependencies [331c378]
- Updated dependencies [331c378]
  - @usefillo/core@0.25.0

## 0.24.1

### Patch Changes

- @usefillo/core@0.24.1

## 0.24.0

### Patch Changes

- @usefillo/core@0.24.0

## 0.23.1

### Patch Changes

- @usefillo/core@0.23.1

## 0.23.0

### Patch Changes

- @usefillo/core@0.23.0

## 0.22.0

### Patch Changes

- 292105d: Keep arrow-key scrolling working in WebKit when a form's page headings are visually hidden. Pagination now focuses the visible question group when the heading has no visible layout size.
- Updated dependencies [cc0659c]
  - @usefillo/core@0.22.0

## 0.21.0

### Minor Changes

- 3c4ae08: Add opt-in page browsing for render-only form previews. Native Next keeps validation and branching, while Skip opens later pages without answering or sending data. Back returns through the pages visited, and preview submissions keep the native success screen without following live redirects.

### Patch Changes

- 3c4ae08: Use straight SVG selection checks instead of font-dependent checkmark characters. Consolidate default form typography into five text sizes and three weights, with matching sizes for questions, answer controls, and helper text. Both renderers preserve host font inheritance and custom styling.
- 983d97f: Keep icon choice labels aligned when selected by placing the checkmark after the label. Applies to single- and multiple-choice fields.
- Updated dependencies [3c4ae08]
  - @usefillo/core@0.21.0

## 0.20.0

### Patch Changes

- b373032: Mark automatically generated "Powered by Fillo" attribution links as `nofollow` so site-wide embeds do not pass ranking credit.
  - @usefillo/core@0.20.0

## 0.19.0

### Patch Changes

- 1e6940a: Make code-form draft and staged previews state that responses are not live, link developers directly to the required Fillo publish step, and make server-confirmed publication a required agent completion check.
- 1e6940a: Make unthemed embeds inherit the host page's CSS color scheme and font, while retaining explicit light, dark, and system-driven modes. Fixed hex backgrounds still select a readable light or dark control palette.
- Updated dependencies [1e6940a]
- Updated dependencies [1e6940a]
  - @usefillo/core@0.19.0

## 0.18.0

### Patch Changes

- 87926fb: Add project lifecycle commands to the CLI and local MCP server. Ordinary human-approved logins can list, create, and select isolated projects inside their billed workspace, while handoffs and remote grants remain pinned to their approved project.

  Clarify the core client contract so browser-safe publishable keys are described as project keys.

- 9294f43: Answer text is now the same size everywhere: choice option labels, ranking labels, and the "Other" free-text input match typed answers (1em) instead of running slightly smaller. All form text also switches from rem (page-root scale) to em (form scale), so labels and answers keep their proportions on host pages whose root and body font sizes differ; on a default 16px page nothing moves except the answer-text alignment. New `--fillo-font-size` token on the form root (default: inherit) — set it once to pin or scale the entire form's type.
- bb9c5fc: Keep respondent-facing form failures concise and actionable. Network, unavailable-form, and verification errors no longer expose CORS, Content Security Policy, provider domains, form identifiers, or other developer troubleshooting details; host applications still receive the original diagnostics through the SDK error surfaces.
- Updated dependencies [87926fb]
- Updated dependencies [bb9c5fc]
  - @usefillo/core@0.18.0

## 0.17.0

### Minor Changes

- 9abf137: The human check is now invisible by default. In bridge mode the challenge frame stays collapsed while Cloudflare's silent verification runs — most respondents never see a box and the form looks fully native. The widget appears only when Cloudflare needs the visitor to act (reported by the bridge via `fillo:challenge:interactive`/`interactive-done`), then folds away after the solve. New `challengeAppearance` option on both renderers: `"interaction-only"` (default) or `"always"` for the classic visible box.
- a443d13: The human check (Turnstile) now works on any embedding domain. Renderers load the check inside a small Fillo-hosted challenge frame (`/embed/challenge`) instead of injecting Cloudflare's script into the host page, so the widget always runs on the Fillo deployment's own hostname — the only one Cloudflare needs to allowlist — and host pages no longer need any Cloudflare CSP entries (`frame-src` for your Fillo origin replaces them). Servers advertise the frame via the new `challenge.bridgeUrl` field; against older servers that don't send it, renderers keep the previous direct-render behavior. Both renderers also gain `challengeTheme` (`"auto" | "light" | "dark"`) so apps that manage their own theme can match the widget to it.

### Patch Changes

- Updated dependencies [a443d13]
  - @usefillo/core@0.17.0

## 0.16.1

### Patch Changes

- 96d5a78: Broaden npm keywords so the packages surface in registry search; repository
  metadata ships with this release. The linked release group carries the metadata
  out on the next publish — no code or public API changes.
- Updated dependencies [96d5a78]
  - @usefillo/core@0.16.1

## 0.14.0

### Patch Changes

- 16b5c8d: Hosted-form completion polish: the success screen's check is now an affirming filled mark (a solid primary disc with a contrast-colored check that flips per theme and honors the host's `--fillo-primary`) instead of a faint gray ring, with steadier spacing. The DOM renderer ships the identical mark, keeping the two SDK stylesheets in sync.
- Updated dependencies [3f1aaef]
  - @usefillo/core@0.14.0

## 0.13.0

### Minor Changes

- 4676887: Repeating groups: a new `repeating_group` field kind renders a small
  template of fields as a card and lets respondents add or remove bounded
  instances of it — guest lists, order line items, any "one row per thing"
  question. `maxInstances` is required (1–20); `minInstances` (default 1)
  governs completeness instead of the generic `required` flag, which the
  container forces off. The stored value is a locked array of objects, one
  per instance, each keyed by child field id — the same canonical shape a
  top-level field of that kind would store, never a flattened string.
  Template fields are drawn from a restricted v1 allowlist (short/long
  text, email, url, phone, number, select, multi_select, dropdown,
  checkbox, date, rating, linear_scale); a child's `visibleIf` may only
  reference a sibling in the same group instance, and nothing outside a
  group can reference a child or vice versa — both directions are schema
  errors, not silent no-ops. The server validates the instance count in
  both directions (a real 422, unlike a calculated field's ignore rule)
  and every child per instance through the same per-kind rules a
  top-level field uses, with child errors keyed
  `${groupId}.${index}.${childId}`; an unknown key inside a submitted
  instance is dropped silently, matching the existing tamper convention.
  Both renderers give each instance an "«item» n of m" card, a labelled
  Add (disabled at the max) and Remove (disabled at the floor) per
  instance, and move focus to the previous card (or Add, for the first)
  on remove — never `<body>` — with polite add/remove announcements. The
  responses grid shows a one-line summary ("3 × Guest: Ada, Grace,
  Alan"); CSV export writes wide, schema-`maxInstances`-capped columns so
  the header never shifts between rows; webhooks, the API, and Zapier
  carry the raw instance array alongside that same summary text, and
  Sheets/Notion carry the summary text only in this release — a child
  record per instance is a deliberate later step. Forms containing a
  repeating group serve a raised minimum SDK version (0.13.0): unlike a
  calculated field, an older SDK doesn't just miss a display row — its
  schema normalizer drops the whole section silently — so it fails fast
  with an update message instead; group-free forms are served
  byte-identically.

### Patch Changes

- Updated dependencies [4676887]
  - @usefillo/core@0.13.0

## 0.12.1

### Patch Changes

- d4e3b24: Show actionable, field-aware required messages in the default renderers, clear stale file-required validation as soon as a valid upload starts, and revalidate upload-form storage readiness on each visit so a disconnected destination never remains enabled from cache.
- Updated dependencies [d4e3b24]
  - @usefillo/core@0.12.1

## 0.12.0

### Minor Changes

- 36dfa8b: Number fields' `notation` gains two author-fixed styles alongside the
  browser-detected `"grouped"`: `"grouped-comma"` always renders `1,234.56`
  (comma groups, dot decimal) and `"grouped-dot"` always renders `1.234,56`
  (dot groups, comma decimal), regardless of the respondent's locale — for
  forms whose copy already commits to one convention. The new core helper
  `localeForNotation` maps a notation value to the locale both renderers pin
  the separators with. The grouped parser is also hardened symmetrically:
  where the group separator is a comma, a separator run that isn't exact
  3-digit grouping now reads as a decimal mark — `"12,5"` parses to `12.5`
  instead of silently stripping to `125` — mirroring the structural rule
  dot-grouping locales already had. In both families a zero-led head is
  never grouping (grouped output can't produce one), so `"0,123"` — and
  de-DE's `"0.123"`, previously misread as `123` — now parses as the decimal
  `0.123`. Stored values stay canonical dot-decimal
  text/numbers everywhere; older embeds still degrade to a plain, working
  number input without raising the form's minimum SDK version.

### Patch Changes

- 54c7315: Keep upload progress, retry, and remove controls aligned across active, failed,
  and completed file rows. Require every active embed to resolve a real Fillo
  target, add explicit transportless `renderOnly` previews, expose the resolved
  form id for browser verification, and distinguish preview-disabled uploads
  from storage or connection failures.
- b1cb3a4: Input quality: five items carried forward from the audit ledger
  (docs/decisions/input-quality.md) are fixed. `aria-required` no longer lands
  on `role="group"`/`role="button"` hosts (multi_select, ranking, and matrix's
  wrappers; the file_upload dropzone) — only real inputs and `role="radiogroup"`
  support it, and axe flagged the old blanket behavior as critical in both
  renderers. Matrix's empty corner cell renders as `<td>` instead of an empty
  `<th>`. `@usefillo/dom`'s file_upload gains the same activatable dropzone
  `@usefillo/react` already had — a labelled `role="button"` target with
  Enter/Space activation and drag & drop, forwarding to a now visually-and-
  accessibility hidden native input — closing the last renderer-parity gap in
  the file upload control. `@usefillo/dom` also no longer swallows the first
  pointer click after editing a text field: a blur-triggered rebuild now
  defers past the same click gesture instead of replacing the click's target
  node out from under it. The phone country-picker popover positions itself
  correctly in `dir="rtl"` forms instead of nudging (or failing to nudge) in
  the wrong direction.
- Updated dependencies [54c7315]
- Updated dependencies [36dfa8b]
- Updated dependencies [b1cb3a4]
  - @usefillo/core@0.12.0

## 0.11.0

### Minor Changes

- 024f361: Calculated fields: a new `calculated` field kind computes a number from other
  numeric answers with a typed expression (sum, difference, product, quotient,
  min, max, rounding, conditionals) — no formula strings. The value recomputes
  live as respondents type, feeds piping, conditions, and page jumps, and is
  always recomputed on the server at submit, so a tampered client value is
  ignored by construction. Both renderers show it as a read-only display row
  (label + formatted value with decimals/prefix/suffix, em dash while
  unanswered) under the new `calculated` appearance slot. Forms containing a
  calculated field serve a raised minimum SDK version (0.11.0) so older embeds
  fail fast with an update message instead of rendering the form without the
  row and mis-running logic that reads it; calc-free forms are served
  byte-identically.
- 05bf67e: Input quality: every field kind audited against an interaction contract
  (APG/React Aria/GOV.UK) and brought up to it. Phone now covers every ITU
  dialing code (~247 countries, names localized via Intl.DisplayNames) and
  typing `+` to start an international number works instead of corrupting
  the value; the country picker gains the full closed-state keyboard map,
  Tab-away closing, and screen-reader announcements. Failed submits render
  one GOV.UK-style error summary (focused, links to each field) instead of
  N competing per-field alerts. Rating/scale keyboard follows APG (clamped
  arrows, Home/End, RTL-aware; keyboard can no longer silently clear a
  checked value; labels are click-wired). Ranking announces positions and
  never strands focus; the signature canvas exposes signed/empty state;
  matrix rows are proper labelled radiogroups with ≥24px targets and a
  stacked mobile layout. The dom renderer's file upload gains react's full
  per-file UI (individual progress, cancel, retry, remove — concurrent
  uploads replace the one-per-field limit) and honest progress on forms
  with page jumps. Focus rings, pointer targets, forced-colors, RTL, and
  placeholder contrast are standardized in both stylesheets. Email/URL
  inputs set autocomplete. Formatted number inputs filter impossible
  keystrokes (letters, second decimal marks) instead of silently accepting
  them, locale-aware. Dark: `theme={{background, text}}` now infers
  `colorScheme` from the background's luminance, so near-invisible text
  combinations are unreachable. Breaking note for custom dom renderers:
  `FieldRenderContext.uploadProgress` (aggregate per-field fraction) was
  replaced by internal per-file upload state.
- 25fd16c: Number fields gain optional display formatting: `decimals`, `prefix`, and
  `suffix` format the rendered value (responses grid, CSV, notification
  emails, Zapier's `formatted` map) the same way calculated fields already do,
  and `notation: "grouped"` shows browser-locale thousand separators in the
  SDK input while it's unfocused. Everything is display-only — the stored
  value, `answers` payloads, piping, and Google Sheets numeric cells all keep
  the exact number the respondent typed — and a formatted number field does
  not raise the form's minimum SDK version; older embeds simply render a
  plain, unformatted number input instead of the grouped/adorned one. Also
  fixes calculated fields' `prefix`/`suffix` to keep edge spacing, so a suffix
  of `" kg"` renders "3 kg" as documented instead of silently trimming to
  "3kg".

### Patch Changes

- da2b3ed: Keep upload hints truthful by honoring the server-owned per-file limit for temporary storage, render a consistent success mark that does not depend on the host font, and replace the blurred not-open overlay with a calmer inline state.
- 7517be7: Show concise retry copy for temporary-storage service failures and correctly recognize Cloudflare R2 as non-versioned during upload safety checks.
- Updated dependencies [024f361]
- Updated dependencies [da2b3ed]
- Updated dependencies [05bf67e]
- Updated dependencies [25fd16c]
- Updated dependencies [7517be7]
  - @usefillo/core@0.11.0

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
- f8d4a8d: Expose server-authoritative response and upload availability independently so React and DOM renderers disable unavailable file controls without blocking ordinary answers or completed-file submissions.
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
- Updated dependencies [9246bce]
- Updated dependencies [f8d4a8d]
- Updated dependencies [fa773f5]
- Updated dependencies [6ba0eb8]
- Updated dependencies [e3f143f]
  - @usefillo/core@0.10.0

## 0.9.0

### Minor Changes

- cef2cad: Page jumps and early exit (logic depth P1). A form page can now carry a `next`
  array of `JumpRule`s (`{ when, to }`) that branch the flow: when a rule's
  conditions match (the same `when()`/`visibleIf` model, AND-combined), navigation
  goes to another page's id or `"end"` to finish the form early. Rules evaluate
  top-to-bottom, first match wins; a page with no matching rule continues linearly,
  and a form with no `next` behaves exactly as before (fully backward-compatible —
  no schema-version bump).

  The client renderer, the server validator, and the funnel agree on which pages
  are reachable through one shared engine (`resolveNextPage` / `reachablePageIds` /
  `reachableFieldIds`, exported from `@usefillo/core`): a legitimately jumped-over
  or early-ended submission no longer 422s on a skipped page's required field, and
  those answers are dropped like logic-hidden ones. `@usefillo/react` inherits
  terminal-aware `isLastPage` (the footer reads Submit and one-tap early-end
  auto-submits), and `back()` follows the visited path across a jump.

- e2d4b10: Add an opt-in "require a human check" control (Cloudflare Turnstile). A form can
  now require a human-verification challenge before a submission is accepted: the
  SDK renders a headless Turnstile widget in the host's DOM (no Tailwind, no Next,
  SSR-safe, and zero third-party JavaScript until a form actually needs it), and
  Fillo verifies the token server-side — a missing or forged token is rejected,
  regardless of what the client rendered. Fillo hosts the keys, so customers just
  toggle it on.
  - `@usefillo/core`: `TrustPolicy.challenge?: "off" | "turnstile"` on
    `FormSettings.trust`, a public `ChallengeConfig` (`{ provider, siteKey }`)
    carried on `PublishedForm` and `SyncFormResult`, `SubmitMeta.challengeToken`,
    and controller wiring that attaches the token, holds submit until the check is
    solved, and resets the widget on a server rejection. Built behind a provider
    seam so a second provider is a small future add.
  - `@usefillo/react`: `<FilloForm>` renders the widget (new `turnstile` slot) when
    the form requires one, keeps submit disabled until it's solved, refreshes an
    expired token, and degrades with a clear message if the script can't load.
  - Code-defined forms receive the challenge config through the sync lane: a
    synced schema with `settings.trust.challenge = "turnstile"` gets the public
    site key on the sync response, derived from the live schema (staged changes
    don't gate until published), so the widget renders wherever the server
    enforces the check.
  - Challenge-enabled forms serve a raised `minSdkVersion` (0.9.0, the release
    that ships the widget): older SDKs fail fast with the clear "update
    @usefillo/\*" error instead of rendering a form whose every submit is
    rejected.

  Backward-compatible: a form with no challenge configured behaves exactly as
  before and loads no Turnstile script.

### Patch Changes

- Updated dependencies [cef2cad]
- Updated dependencies [e2d4b10]
  - @usefillo/core@0.9.0

## 0.8.0

### Minor Changes

- c8dd79a: Renderer correctness, submission UX, and SDK hardening from the July 2026 review.
  - Cross-page conditional logic: a field controlled by an answer on another page
    now renders and validates exactly when the server keeps it, so a field is never
    shown-then-silently-dropped on submit (or hidden while still required).
  - A server-side validation error for a field on another page now jumps to that
    page (or shows a submit error) instead of leaving a silent, dead submit button.
  - Repeat submissions on a person-limited form expose `duplicateSubmission` /
    `updatedSubmission` state, and the default renderer shows an "already answered"
    notice instead of a false success screen (only for a verified `identify()`
    repeat — unverified claims are indistinguishable from a first submit).
  - `fetchOwnResponse` sends the active scope value so prefill-for-edit on a scoped
    form returns the entry for this scope, not the newest across all scopes.
  - New `FILLO_MIN_SDK_VERSION` export: the server now advertises a deliberate
    minimum-SDK floor rather than its own build version, so a server release no
    longer forces every embed onto the latest pinned version.
  - Field, validation, and upload strings are now overridable via
    `FilloFieldStrings` / `FilloRendererStrings` for full localization; failed
    uploads offer Retry and no longer count against the file limit; the matrix
    field's row semantics and accessibility are corrected. Shared helpers moved
    into core; the public core surface is an explicit barrel.

### Patch Changes

- c8dd79a: Expose stable API error codes on `FilloError` and make code-defined forms render only a server-confirmed schema in production. React and DOM now show a loading state during bounded sync retries, render the authoritative live snapshot while code changes await trusted sync/review, keep resolved integration warnings in developer error surfaces, show respondents a generic unavailable state after unresolved failures, preserve intentional render-only and local-development use, avoid unsafe cross-page caching of staged fallbacks, and re-verify the live schema before submit so stale pages stop safely without dropping entered answers.
- be2abfa: Harden schema validation, conditional logic, resumed uploads, server-finalized resumable S3 multipart uploads, renderer lifecycle and accessibility, concurrent file handling, and CLI argument/config safety.
- Updated dependencies [79ef430]
- Updated dependencies [025ce57]
- Updated dependencies [35a487f]
- Updated dependencies [c8dd79a]
- Updated dependencies [c8dd79a]
- Updated dependencies [be2abfa]
  - @usefillo/core@0.8.0

## 0.7.0

### Minor Changes

- 2c2ba36: identify(): pass your app's account context for the person filling the form —
  `respondent: { id, email?, name?, traits? }` on `<FilloForm>`,
  `<FilloProvider>`, `renderForm`, and `createFormController` (`id` is your own
  user id). Late-bindable after your session loads (`setContext`; the DOM
  renderer adds `setRespondent`). Fillo records it with the response as an
  unverified claim, keeps a living per-workspace profile (latest fields,
  shallow-merged traits), and includes a `respondent` block in webhook and
  Zapier payloads — so responses, exports, and handoffs can say who answered.
  Identity enriches; it never gates.
- 0140045: Person-keyed responses, identity verification, and cross-device resume.
  - `respondent.hash` (identity verification): compute HMAC-SHA256 of the user
    id with your workspace identity secret ON YOUR SERVER and pass it alongside
    `respondent`. Once the workspace holds a secret, Fillo records identity only
    with a valid hash; payloads and the dashboard mark those respondents
    verified. Verified identities also pick up their saved-progress draft on
    any device (the draft token is rotated to the newest device).
  - `settings.submissionLimit: "once_per_person"`: one response per identify()
    external id — repeat submits answer with the standing response
    (`duplicate: true`); anonymous submits are rejected.
  - `settings.responseMode: "upsert"`: one LIVING response per person — repeat
    submits update it in place (`SubmitResult.updated`), webhooks fire
    `response.updated` (X-Fillo-Event + body.event), and verified respondents
    get their previous answers prefilled for editing (`editingPrevious` state,
    `editNotice` string, notice in both framed renderers).
  - New client methods: `fetchOwnResponse`; `CreatedDraft.existing` marks a
    cross-device draft pickup.

- 6f995a6: Save & resume: forms with `settings.saveProgress` autosave in-progress answers
  to Fillo and restore them when the respondent returns.
  - Core: the controller debounce-saves after each change, checkpoints on page
    transitions, restores after hydration (initialData and URL prefill win), and
    hands the draft to submit so the server deletes it with the response commit.
    New `FilloClient` methods `createDraft`/`getDraft`/`saveDraft`/`deleteDraft`
    (per-draft `X-Fillo-Draft-Token` bearer); new `FormController` methods
    `flushDraft()`/`resetDraft()` and state flag `resumedDraft`. Persistence is
    best-effort and silent — it never blocks typing, navigation, or submit.
  - React: `FilloApi` exposes `resumedDraft`/`flushDraft`/`resetDraft`;
    `<FilloForm>` shows a themeable resume notice (new `resume` appearance slot,
    `resumeNotice`/`resumeStartOver` strings) with a Start over action, and both
    `<FilloForm>` and `<FilloProvider>` flush pending saves on
    pagehide/visibility-hidden.
  - DOM: same notice, flush wiring, and new `flushDraft()`/`resetDraft()` on
    `FilloDomForm`.
  - Core bundle budget deliberately raised 26 → 28KB gz for the draft protocol.

  Unsubmitted drafts live server-side for 7 days (sliding) and are deleted on
  submit or "Start over".

### Patch Changes

- 63a0355: Once-per-visitor forms no longer scroll-hijack or redirect on remount. When a visitor had already answered a `once_per_visitor` form, every remount (in an SPA, every route change) replayed the "just submitted" reactions: `<FilloForm>` moved focus onto the success screen — scrolling it into view and drawing a focus ring — and a configured `redirectUrl` navigated the host page away. The engine now distinguishes a submit that happened in this mount from the restored gate via a new `restoredSubmission` flag on the controller state (also on `FilloApi`), and `<FilloForm>` only focuses the success screen and runs `redirectUrl` for a live submit. Headless renderers can use the same flag to skip their own one-time success reactions.
- Updated dependencies [a803417]
- Updated dependencies [aa44a83]
- Updated dependencies [9c64665]
- Updated dependencies [2c2ba36]
- Updated dependencies [0140045]
- Updated dependencies [63a0355]
- Updated dependencies [6f995a6]
- Updated dependencies [5b1de34]
  - @usefillo/core@0.7.0

## 0.6.2

### Patch Changes

- 43827d2: Docs-review fixes: `FILLO_SDK_VERSION` is now injected from package.json at build (it had silently stayed at 0.5.0, which would eventually brick the min-SDK gate); a client-without-sync-handle now gets its own accurate console diagnosis instead of the misleading "no client" warning; `data-option` joins the documented data-attribute contract and `FILLO_THEME_VARS` exports the theme-token table; content blocks' `visibleIf` is now typed (runtime already accepted it); the last "headless is paid" doc-comment removed from @usefillo/dom.
- Updated dependencies [43827d2]
  - @usefillo/core@0.6.2

## 0.6.1

### Patch Changes

- beeaafb: Upload hardening (found by the customer e2e harness) + refreshed READMEs:
  - The hidden file input no longer starts an upload before the form has a submission target (previously a programmatic change event could POST to an undefined form id).
  - Failed uploads surface the server's actionable message ("This form has no file storage connected — …") instead of a generic "try again".

- Updated dependencies [beeaafb]
  - @usefillo/core@0.6.1

## 0.6.0

### Minor Changes

- f2a7f5a: JSX authoring: write forms as components.

  ```tsx
  "use client";
  import { Fillo, when } from "@usefillo/react";

  <Fillo.Form id="contact" title="Talk to us" client={client}>
    <Fillo.Text id="name" label="Your name" required />
    <Fillo.Email id="email" label="Work email" required />
    <Fillo.Select id="topic" label="Topic">
      <Fillo.Option id="sales" label="Sales" />
      <Fillo.Option id="support" label="Support" />
    </Fillo.Select>
    <Fillo.LongText
      id="message"
      label="How can we help?"
      visibleIf={when("topic").eq("support")}
    />
  </Fillo.Form>;
  ```

  - Field elements are **inert descriptors** compiled — never rendered — into the exact `CodeForm` that `defineForm()` produces: byte-identical JSON, identical content hash, so switching authoring styles never stages a spurious draft. The sync pipeline, server, and dashboard see no JSX.
  - One component per block kind plus `Fillo.Page` (multi-page) and `Fillo.Option`; `Fillo.defineForm(<Fillo.Form …/>)` compiles at module scope for headless/CLI use. `when()` builds `visibleIf` conditions as plain data.
  - Every forbidden pattern fails **loudly in production too** with a fix-it message and stable error code: missing/duplicate ids, host tags or wrapper components as children, opaque (server-component) types, unknown/typo'd props, options-prop-vs-children conflicts. Conditional questions are `visibleIf`, never conditional JSX — a dev warning flags unstable structure.
  - Define forms in a client module (`"use client"`); pass the compiled value across boundaries. `defineForm()` remains first-class and canonical — JSX is sugar that compiles to it.

- 1309582: The Tailwind styling contract, plus the surface-default alignment.
  - **`appearance` prop** on `<FilloForm>` and `<FilloProvider>`: 19 named slots (`root`, `field`, `label`, `control`, `option`, `button`, …) accepting class strings or `(state) => string` functions, appended after the built-in `fillo-*` classes so your utilities win by cascade order. Per-field overrides via `appearance.fields`. `appearance.theme` is the highest-precedence theme source. The Powered-by badge is deliberately not a slot.
  - **`data-*` state contract** emitted on every rendered part: `data-fillo` (slot name), `data-kind`, `data-field`, `data-invalid`, `data-required`, `data-selected` (options, stars, scale steps), `data-checked` (checkbox/toggle), `data-drag-over` (upload), and `data-state`/`data-page` on the root — so `data-[invalid]:border-red-400` and friends just work. BEM modifier classes keep being emitted alongside.
  - **`styles.unlayered.css`**: a second stylesheet artifact with the cascade-layer wrapper stripped, for Tailwind v3 / reset-heavy sites where layered defaults lose to any unlayered CSS.
  - Multi-page progress width is now driven by `--fillo-progress-value` instead of an inline `width`, so `progressFill` can be fully restyled.
  - Auto-submit decisions (`shouldAutoSubmit`/`needsExplicitSubmit`) moved into `@usefillo/core` — one implementation shared by every renderer.
  - `useFilloController` now defaults `surface` to `"headless"`, matching `@usefillo/core`; the framed renderers pass `"default"` explicitly.

### Patch Changes

- f4f4a8b: Two fixes found by the new install-as-a-customer e2e harness:
  - **URL prefill now works in embeds**, not just the hosted page: hidden fields read their `paramName` from the page's query string, and any field can be prefilled by id (`?email=…`) — previously embedded hidden campaign fields silently stored nothing. Applied after hydration; explicit `initialData` and typed answers win.
  - **`createClient({ baseUrl })`**: point the SDK at a different Fillo server (staging, tests, a proxy on your own domain).

- aaf29e0: Data-loss fixes for code-defined forms — a patch with deliberate additive API so the fixes propagate to every `^0.5` install on reinstall.
  - **Submissions can no longer be silently dropped.** A rate-limited or failed mount-time sync used to leave the form without a submission target; submit now resolves the target on the spot (`resolveFormId`, wired automatically in `<FilloForm>` and `renderForm`), syncs retry transient failures with backoff honoring `Retry-After`, and every failed submit shows a visible, answer-preserving error (`state.submitError`) in both renderers instead of an unhandled rejection. Blocked requests (extension / firewall / CSP) get a distinguishable message.
  - **Server error messages reach the respondent.** Non-422 submit failures now surface the server's own `error` body ("Form not found — …", workspace closed) instead of a bare status code.
  - **Draft lifecycle is visible.** `syncForm` returns `status` / `staged` / `warning` (previously dropped); the SDK logs a publish reminder for drafts and staged changes.
  - **Honeypot is inline.** The spam trap and the upload live region are hidden without the optional stylesheet (and re-asserted via CSSOM under strict CSP) — a Tailwind-only embed no longer shows real humans a fillable trap.
  - **`FormField` respects conditional logic** — it no longer renders fields whose answers the engine discards at submit.
  - The SDK sends `X-Fillo-Client` (version) with JSON requests for server-side observability, and `useFilloController` warns once when no explicit `surface` is passed — a future release defaults it to `"headless"` to match `@usefillo/core`.

- 93e3d6e: Sync cache + honest draft lifecycle.
  - **Returning visitors stop re-registering forms**: successful code-form syncs persist in localStorage (published 1h, drafts 60s — publishing flips visitors fast), so steady traffic no longer POSTs `/forms/sync` on every page load. Submit-time resolution always bypasses the cache. Stored values are PII-free: form id, slug, status, content hash, timestamp.
  - **Draft forms are honest in production**: a code-defined form that hasn't been published renders a "This form isn't live yet" panel instead of a fillable form whose submissions silently fail; in development it renders normally with a banner. (`renderError` receives a 403 `FilloError` if you want your own UI.)
  - **No more hydration mismatch on `once_per_visitor` forms**: the localStorage-based "already submitted" gate now applies right after hydration instead of during SSR-visible render.

- Updated dependencies [f4f4a8b]
- Updated dependencies [f2a7f5a]
- Updated dependencies [aaf29e0]
- Updated dependencies [1309582]
- Updated dependencies [93e3d6e]
  - @usefillo/core@0.6.0

## 0.5.4

### Patch Changes

- f0af5bc: Keep the phone country dropdown inside the viewport on short or narrow embeds, and use browser timezone as a privacy-light phone country hint before falling back to browser locale.
- 84a3cb8: React renderer accessibility and correctness fixes:
  - File-upload field: the accessible name, required/invalid state, and error association move to the operable dropzone (they were on the hidden `<input>`, so screen readers heard an unnamed button and focus-to-error was a no-op).
  - Focus is moved and announced on view changes: the success screen is focused/`role="status"`, and multi-page Next/Back moves focus to the new page.
  - Phone field no longer causes a hydration mismatch (initial country is seeded deterministically, then upgraded from timezone/locale after mount), and its country picker returns focus to the trigger on Escape/close.
  - The component-override maps (`FieldComponents`/`CustomComponents`) now narrow the field to its concrete kind, so overrides read `field.options`/`field.config` without a cast.
  - Custom field components re-render on `api.status`/`api.uploading`/`api.pageIndex` changes instead of reading stale engine state.
  - Inline callback props (`onError`/`onChange`/`onSubmitted`) are ref-stabilized so they can't retrigger the load effect and remount the form.

- Updated dependencies [f85e41c]
- Updated dependencies [f0af5bc]
- Updated dependencies [299facb]
  - @usefillo/core@0.5.1
