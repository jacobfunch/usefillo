import { clientTelemetryHeaders } from "../lib/client-telemetry.js";
import { API, networkFailure, REQUEST_TIMEOUT_MS, requireTokenFor } from "../lib/api.js";
import { enumFlag, type Flags, flagString, optionalStringFlag } from "../lib/flags.js";
import {
  bold,
  boldRaw,
  die,
  dim,
  dimRaw,
  emitResult,
  jsonMode,
  okMark,
  terminalText,
} from "../lib/output.js";
import type { Command } from "../lib/registry.js";
import { login } from "./auth.js";
import { readConfig } from "../lib/config.js";
import { claimCommand } from "./claim.js";
import { existingAccountWorkspace } from "./init.js";
import { installSkill } from "./skill.js";

async function bootstrapStandalone(flags: Flags, apiBase: string): Promise<void> {
  const json = jsonMode(flags);
  const targets = installSkill(flags, { quiet: json });
  const workspace = await existingAccountWorkspace(apiBase);
  if (workspace) {
    if (json)
      return emitResult({
        existing: true,
        connected: true,
        workspace,
        skill: { installed: true, targets },
      });
    console.log(`  ${okMark()} Connected to ${bold(terminalText(workspace))}.`);
    return;
  }
  const cfg = readConfig();
  if (
    cfg.pk &&
    (cfg.activeContext === "provisional" || cfg.claimToken) &&
    (cfg.pkApi ?? API) === apiBase
  ) {
    return claimCommand.run([], flags);
  }
  await login(flags, { skillTargets: targets });
}

const AGENT_ACTIONS = ["claim_required", "storage_required", "publish_required"] as const;
type AgentAction = (typeof AGENT_ACTIONS)[number];

// Statuses the CLI may post to an agent run. Keep in sync with
// AGENT_RUN_STATUSES in apps/web/src/lib/agent-runs.ts — that server enum also
// has "copied", which only the browser modal posts, never the CLI.
const AGENT_EVENT_STATUSES = [
  "created",
  "connected",
  "asking",
  "planning",
  "installing",
  "editing",
  "checking",
  "needs_action",
  "done",
  "error",
] as const;
type AgentEventStatus = (typeof AGENT_EVENT_STATUSES)[number];

const FORM_STATUSES = ["draft", "published"] as const;
type FormStatus = (typeof FORM_STATUSES)[number];

async function agent(subcommand: string | undefined, flags: Flags) {
  const apiBase = flagString(flags, "api")?.replace(/\/$/, "") ?? API;
  const run = flagString(flags, "run");
  const token = flagString(flags, "token");
  if (!subcommand || subcommand === "help" || subcommand === "--help" || subcommand === "-h") {
    return agentHelp();
  }
  if (flags.account !== undefined && flags.account !== true) {
    die("--account does not take a value.");
  }

  if (subcommand === "bootstrap") {
    if (Boolean(run) !== Boolean(token)) die("--run and --token must be provided together.");
    if (!run || !token) return bootstrapStandalone(flags, apiBase);
    // With run/token → the browser-watched handoff: install the skill and
    // report progress into the run the browser is streaming.
    installSkill(flags);
    if (flags.account === true) {
      // The agent command stays human-only: shield the inner login from a
      // --json the caller may have passed so its output stays consistent.
      await login({ ...flags, json: false }, { continueToAgentRun: true });
    }
    return connectAgentRun(apiBase, run, token, flags.account === true);
  }

  if (!run || !token) {
    die("Usage: fillo agent <connect|event> --run <id> --token <token> [--api <url>]");
  }

  if (subcommand === "connect") {
    return connectAgentRun(apiBase, run, token, flags.account === true);
  }

  if (flags.account === true) {
    die("--account can only be used with `fillo agent bootstrap` or `fillo agent connect`.");
  }

  if (subcommand === "event") {
    const status = enumFlag(flags, "status", AGENT_EVENT_STATUSES);
    const message = flagString(flags, "message");
    if (!status)
      die('Usage: fillo agent event --status <status> --message "<what the human does next>"');
    const action = enumFlag(flags, "action", AGENT_ACTIONS);
    const formStatus = enumFlag(flags, "form-status", FORM_STATUSES);
    const formId = optionalStringFlag(flags, "form-id");
    if ((status === "done" || status === "needs_action") && !formId) {
      die(`--form-id is required when --status is ${status}.`);
    }
    if (status === "needs_action" && !action) {
      die("--action is required when --status is needs_action.");
    }
    await postAgentEvent(apiBase, run, token, {
      status,
      message,
      appUrl: flagString(flags, "app-url"),
      action,
      formId,
      formName: flagString(flags, "form-name"),
      formStatus,
    });
    console.log(`  ${okMark()} Progress sent.`);
    return;
  }

  die(`Unknown agent command: ${subcommand}`);
}

async function connectAgentRun(
  apiBase: string,
  run: string,
  token: string,
  attachAccount: boolean,
) {
  const account = attachAccount ? await attachAgentAccount(apiBase, run, token) : undefined;
  await postAgentEvent(apiBase, run, token, {
    status: "connected",
    message: "Agent connected. Reading the app now.",
  });
  console.log(`  ${okMark()} Live progress connected.`);
  if (account) {
    console.log(`  ${okMark()} ${bold(account.workspace)}`);
  }
  console.log(`  ${dim("Report next steps with:")}`);
  console.log(
    `  fillo agent event --api ${terminalText(apiBase)} --run ${terminalText(run)} --token <same-token> --status editing --message "Editing the form screen"`,
  );
  console.log(
    `  ${dim("For needs_action or done, lead --message with what the human does next — max 180 chars, longer is cut off.")}`,
  );
}

async function postAgentEvent(
  apiBase: string,
  run: string,
  token: string,
  body: {
    status: AgentEventStatus;
    message?: string;
    appUrl?: string;
    action?: AgentAction;
    formId?: string;
    formName?: string;
    formStatus?: FormStatus;
  },
) {
  let res: Response;
  try {
    res = await fetch(`${apiBase}/api/v1/agent-runs/${encodeURIComponent(run)}/events`, {
      method: "POST",
      headers: {
        ...clientTelemetryHeaders(),
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw networkFailure(apiBase, error);
  }
  const payload = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) die(payload.error ?? `agent progress failed (${res.status}).`);
}

async function attachAgentAccount(
  apiBase: string,
  run: string,
  progressToken: string,
): Promise<{ workspace: string }> {
  const accountToken = requireTokenFor(apiBase);
  let res: Response;
  try {
    res = await fetch(`${apiBase}/api/v1/agent-runs/${encodeURIComponent(run)}/account`, {
      method: "POST",
      redirect: "error",
      headers: {
        ...clientTelemetryHeaders(),
        Authorization: `Bearer ${accountToken}`,
        "X-Fillo-Agent-Run-Token": progressToken,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw networkFailure(apiBase, error);
  }
  const payload = (await res.json().catch(() => ({}))) as {
    workspace?: unknown;
    error?: string;
  };
  if (!res.ok) {
    const hint = res.status === 401 ? " Run `fillo login` and try again." : "";
    die(`${payload.error ?? `account connection failed (${res.status}).`}${hint}`);
  }
  if (typeof payload.workspace !== "string" || !terminalText(payload.workspace)) {
    die("Fillo returned an invalid workspace connection.");
  }
  return { workspace: terminalText(payload.workspace) };
}

function agentHelp() {
  console.log(`
  ${boldRaw("fillo agent")} — report live progress back to a Fillo prompt modal

  ${boldRaw("Commands")}
    agent bootstrap     Install the Build with Fillo skill and connect your account
                       ${dimRaw("Uses an existing login or waits for one browser approval")}
                       ${dimRaw("--api <url>               target a different Fillo deployment")}
                       ${dimRaw("--run <id> --token <token>   attach to an open browser setup")}
                       ${dimRaw("--account   authorize the workspace for a browser setup")}
    agent connect       Connect a coding-agent run to the open browser modal
                       ${dimRaw("--account   attach the workspace from `fillo login`")}
    agent event         Send a short progress update
                       ${dimRaw(`--status <${AGENT_EVENT_STATUSES.join("|")}>`)}
                       ${dimRaw('--message "What the human does next" (max 180 chars)')}
                       ${dimRaw("--form-id <id> --form-status <draft|published> --form-name <name>")}
                       ${dimRaw("--action <claim_required|storage_required|publish_required>")}
                       ${dimRaw("--app-url <localhost-url>")}
                       ${dimRaw("--run <id> --token <token> --api <url>")}

  ${dimRaw("For --status needs_action or done, lead the message with what the human does")}
  ${dimRaw('next, in one or two sentences, plus the form URL or form id — e.g. "Connect')}
  ${dimRaw('storage in Fillo, publish the form, then submit one test response".')}
  ${dimRaw("Max 180 characters — longer is cut off. Never list changed files in the message.")}
`);
}

export const agentCommand: Command = {
  name: "agent",
  flags: [
    "email",
    "name",
    "workspace-name",
    "pc",
    "run",
    "token",
    "api",
    "account",
    "status",
    "message",
    "app-url",
    "action",
    "form-id",
    "form-name",
    "form-status",
  ],
  run: (args, flags) => agent(args[0], flags),
  help: agentHelp,
};
