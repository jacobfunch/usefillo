import { assertMintedSecret, callApi, failed } from "../lib/api.js";
import { requireConfirm } from "../lib/confirm.js";
import { type Flags, flagString } from "../lib/flags.js";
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

const POLICIES = ["publishable_key", "trusted_only"] as const;

/** The typed Tier C target for `identity disable`: the selected project's slug,
 *  read from whoami so the value is looked up rather than guessed. */
async function projectSlug(): Promise<string> {
  const body = await callApi<{ projectSlug: string }>(
    "/cli/whoami",
    {},
    { fallback: "Couldn't read the selected project.", expect: (b) => Boolean(b.projectSlug) },
  );
  return body.projectSlug;
}

/**
 * The Tier B gate: a human at a terminal runs it directly; an agent or a pipe
 * must carry --confirm for an authorized action. The notice prints either
 * way, and before the write, so it is visible even when the server refuses.
 * Every rule here belongs to `requireConfirm` — this only names the line.
 */
function requireOutwardConfirm(flags: Flags, line: string): Promise<true> {
  return requireConfirm(flags, { tier: "B", ttyIsConsent: true, notice: line });
}

/* ------------------------------------------------------------------ policy -- */

async function policy(value: string | undefined, flags: Flags) {
  const json = jsonMode(flags);
  if (!value || !(POLICIES as readonly string[]).includes(value)) {
    die(`Usage: fillo developers policy ${POLICIES.join("|")}`);
  }
  await requireOutwardConfirm(
    flags,
    "This updates the legacy project policy. Editing form definitions requires an authorized credential.",
  );

  const body = await callApi<{ policy: string }>(
    "/cli/project/code-sync",
    { method: "PATCH", body: JSON.stringify({ policy: value }) },
    { fallback: failed("developers policy"), expect: (b) => Boolean(b.policy) },
  );
  if (json) return emitResult(body);
  console.log(`  ${okMark()} Legacy sync setting saved as ${bold(terminalText(body.policy))}.`);
}

/* ----------------------------------------------------------------- origins -- */

async function origins(subcommand: string | undefined, flags: Flags) {
  const json = jsonMode(flags);
  const set = flagString(flags, "set");
  const clear = flags.clear === true;
  if (set && clear) die("Provide either --set or --clear, not both.");

  if (!set && !clear) {
    if (subcommand !== undefined && subcommand !== "list") {
      die("Usage: fillo developers origins [list] [--set a,b] [--clear]");
    }
    const body = await callApi<{ origins: string[] }>(
      "/cli/project/origins",
      {},
      {
        fallback: failed("developers origins"),
        expect: (b) => Array.isArray(b.origins),
      },
    );
    if (json) return emitResult(body);
    if (body.origins.length === 0) {
      console.log(`  ${dim("The legacy project origin list is empty.")}`);
      return;
    }
    console.log("");
    for (const origin of body.origins) console.log(`  ${terminalText(origin)}`);
    console.log("");
    return;
  }

  const next = clear
    ? []
    : (set ?? "")
        .split(",")
        .map((value) => value.trim())
        .filter(Boolean);
  await requireOutwardConfirm(
    flags,
    next.length === 0
      ? "Clear every origin from the legacy project list."
      : `Replace the legacy project origin list with: ${next.join(", ")}.`,
  );

  const body = await callApi<{ origins: string[] }>(
    "/cli/project/origins",
    { method: "PUT", body: JSON.stringify({ origins: next }) },
    {
      fallback: failed("developers origins"),
      expect: (b) => Array.isArray(b.origins),
    },
  );
  if (json) return emitResult(body);
  console.log(
    body.origins.length === 0
      ? `  ${okMark()} Cleared the legacy project origin list.`
      : `  ${okMark()} Legacy project origins: ${terminalText(body.origins.join(", "))}.`,
  );
}

/* ---------------------------------------------------------------- identity -- */

type IdentityStatus = { enabled: boolean; protectedFormCount: number };

function printProtectedForms(count: number) {
  if (count === 0) return;
  console.log(
    `  ${dim(`${count} ${count === 1 ? "form requires" : "forms require"} verified respondents.`)}`,
  );
}

async function identityStatus(flags: Flags) {
  const body = await callApi<IdentityStatus>(
    "/cli/project/identity",
    {},
    { fallback: failed("developers identity") },
  );
  if (jsonMode(flags)) return emitResult(body);
  // The secret is deliberately absent: it exists in exactly one response, the
  // one that mints it. Status reports only whether enforcement is on.
  console.log(
    body.enabled
      ? `  ${okMark()} Identity verification is ${bold("on")} — respondent claims need a signature.`
      : `  Identity verification is ${bold("off")} — respondent IDs are accepted unsigned.`,
  );
  printProtectedForms(body.protectedFormCount ?? 0);
  if (body.enabled) {
    console.log(
      `  ${dim("The secret is shown only when it is created. Fillo cannot show it again.")}`,
    );
  }
}

async function identityEnable(flags: Flags) {
  const json = jsonMode(flags);
  await requireOutwardConfirm(
    flags,
    "Turning identity verification on means respondent IDs are only trusted when your server signs them — unsigned claims are recorded unverified or held, per each form's policy.",
  );

  const body = await callApi<{
    enabled?: boolean;
    minted?: boolean;
    secret?: string;
    protectedFormCount?: number;
  }>(
    "/cli/project/identity",
    { method: "POST", body: JSON.stringify({}) },
    {
      fallback: failed("developers identity enable"),
      expect: (b) => b.enabled === true,
    },
  );
  if (body.secret) assertMintedSecret(body.secret, "is_", "secret");

  if (json) return emitResult(body);
  if (body.minted !== true) {
    console.log(`  ${okMark()} Identity verification was already on — nothing changed.`);
    console.log(
      `  ${dim("The existing secret can't be shown again. Disable and re-enable to mint a new one.")}`,
    );
    printProtectedForms(body.protectedFormCount ?? 0);
    return;
  }
  console.log(`\n  ${okMark()} Identity verification is on`);
  console.log(`\n  ${body.secret}\n`);
  console.log(`  ${bold("Store it now")} — Fillo cannot show this secret again.`);
  console.log("  Keep it on your server: sign each respondent id with HMAC-SHA256 and pass");
  console.log("  the hash to identify(). Never ship it in client code.\n");
}

async function identityDisable(flags: Flags) {
  const json = jsonMode(flags);

  // Tier C: every verified-only form starts accepting unverified claims. The
  // target is the project slug; the server compares it too and 409s on a
  // mismatch, so a typed value is passed through rather than judged here.
  const confirm = await requireConfirm(flags, {
    tier: "C",
    resolveTarget: projectSlug,
    targetLabel: "the project slug",
    notice: "This stops verifying respondent IDs and destroys the signing secret.",
    refusal:
      "Refusing to disable identity verification without confirmation. Re-run with " +
      '--confirm "<project slug>" (the slug `fillo whoami` prints). A bare --confirm never substitutes.',
  });

  const body = await callApi<{ disabled?: boolean; code?: string }>(
    "/cli/project/identity",
    { method: "DELETE", body: JSON.stringify({ confirm }) },
    {
      // A 409 without `confirm_mismatch` means forms still require verification.
      fallback: failed("developers identity disable"),
      expect: (b) => b.disabled === true,
      on: (res, b) => {
        if (res.status === 409 && b.code === "confirm_mismatch") {
          die(b.error ?? "Pass --confirm with the project slug — nothing was changed.");
        }
      },
    },
  );
  if (json) return emitResult(body);
  console.log(`  ${okMark()} Identity verification is off. Respondent IDs are now unverified.`);
  console.log(
    `  ${dim("Re-enabling mints a NEW secret — your servers must be updated to use it.")}`,
  );
}

async function identity(action: string | undefined, flags: Flags) {
  if (!action || action === "status") return identityStatus(flags);
  if (action === "enable") return identityEnable(flags);
  if (action === "disable") return identityDisable(flags);
  die(`Unknown identity command: ${terminalText(action)} (expected status, enable, or disable).`);
}

async function developers(subcommand: string | undefined, args: string[], flags: Flags) {
  if (!subcommand || subcommand === "help") return developersHelp();
  if (subcommand === "policy") return policy(args[0], flags);
  if (subcommand === "origins") return origins(args[0], flags);
  if (subcommand === "identity") return identity(args[0], flags);
  die(
    `Unknown developers command: ${terminalText(subcommand)} (expected identity or origins).`,
  );
}

function developersHelp() {
  console.log(`
  ${boldRaw("fillo developers")} — identity verification and legacy project settings

  ${boldRaw("Commands")}
    developers origins [list]        Show the legacy project origin list
    developers origins --set a,b     Replace the saved legacy origins
    developers origins --clear       Clear the legacy project origin list
                       ${dimRaw("--confirm   required for agents/pipes on --set and --clear")}
    developers identity status       Is verification on, and what depends on it
    developers identity enable       Turn it on — the secret prints once, store it
                       ${dimRaw("--confirm   required for agents/pipes")}
    developers identity disable      Turn it off — claims are unverified again
                       ${dimRaw('--confirm "<project slug>"   required (see `fillo whoami`); a bare --confirm never substitutes')}

  ${dimRaw("The identity secret is shown ONLY when it is created, here and in the")}
  ${dimRaw("dashboard. `identity status` never prints it and enabling twice never")}
  ${dimRaw("echoes it back — disable and re-enable to mint a new one.")}
  ${dimRaw("--json prints the raw server response on stdout, secret included at mint.")}
`);
}

export const developersCommand: Command = {
  name: "developers",
  aliases: ["dev"],
  flags: ["confirm", "set", "clear"],
  run: (args, flags) => developers(args[0], args.slice(1), flags),
  help: developersHelp,
};
