import { spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { constants, homedir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const REGISTRY = "https://registry.npmjs.org";
const PACKAGES = new Set(["@usefillo/cli", "@usefillo/mcp"]);
const CHECK_INTERVAL = 60 * 60 * 1000;
const stableVersion = (value) => typeof value === "string" && /^\d+\.\d+\.\d+$/.test(value);
const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
};

function newer(candidate, current) {
  const next = candidate.split(".").map(Number);
  const before = current.split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (next[i] !== before[i]) return next[i] > before[i];
  }
  return false;
}

// Launch npm's JS entry directly, including on Windows. Never put user command
// arguments through a shell or modify the project's dependencies/global prefix.
function npmEntry() {
  const nodeDir = dirname(realpathSync(process.execPath));
  const candidates = [
    process.env.npm_execpath,
    join(nodeDir, "node_modules/npm/bin/npm-cli.js"),
    join(nodeDir, "../lib/node_modules/npm/bin/npm-cli.js"),
    ...(process.env.PATH ?? "").split(delimiter).map((dir) => join(dir, "npm")),
  ];
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const path = realpathSync(candidate);
      if (path.endsWith("npm-cli.js")) return path;
    } catch {
      /* Try the next standard npm location. */
    }
  }
  return null;
}

async function installPackage(packageName, version, prefix) {
  const npm = npmEntry();
  if (!npm) return false;
  return new Promise((resolve) => {
    const child = spawn(
      process.execPath,
      [
        npm,
        "install",
        `${packageName}@${version}`,
        "--prefix",
        prefix,
        "--ignore-scripts",
        "--engine-strict",
        "--no-save",
        "--package-lock=false",
        "--audit=false",
        "--fund=false",
        `--registry=${REGISTRY}`,
        `--@usefillo:registry=${REGISTRY}`,
        "--fetch-timeout=10000",
        "--fetch-retries=0",
        "--loglevel=error",
      ],
      {
        // Optional npm diagnostics have no stable machine format and may contain
        // private configuration. Keep both CLI JSON and MCP channels clean.
        stdio: ["ignore", "ignore", "ignore"],
        timeout: 30_000,
        killSignal: "SIGKILL",
        windowsHide: true,
      },
    );
    child.once("error", () => resolve(false));
    child.once("exit", (code) => resolve(code === 0));
  });
}

function installedEntry(prefix, packageName, version) {
  const root = join(prefix, "node_modules", packageName);
  const pkg = readJson(join(root, "package.json"));
  const entry = join(root, "dist/index.js");
  return pkg?.name === packageName && pkg.version === version && existsSync(entry) ? entry : null;
}

// Dependencies are injectable only for local tests; the shipping entrypoints
// always use the fixed public npm registry and the normal npm installer.
export async function resolveLatestRuntime(
  packageName,
  packageRoot,
  {
    cacheRoot = join(homedir(), ".fillo/runtime"),
    env = process.env,
    fetchVersion = async () => {
      const response = await fetch(`${REGISTRY}/${encodeURIComponent(packageName)}/latest`, {
        signal: AbortSignal.timeout(2000),
        redirect: "error",
      });
      if (!response.ok) throw new Error("Version check unavailable");
      return (await response.json()).version;
    },
    install = installPackage,
    now = Date.now(),
  } = {},
) {
  if (!PACKAGES.has(packageName)) return null;
  if (env.FILLO_AUTO_UPDATE === "0" || env.FILLO_RUNTIME_UPDATED === "1" || env.CI) return null;
  // Local development and prerelease testing must execute the checkout itself.
  if (existsSync(join(packageRoot, "src/index.ts"))) return null;
  const current = readJson(join(packageRoot, "package.json"))?.version;
  if (!stableVersion(current)) return null;

  const name = packageName.split("/")[1];
  const metadataPath = join(cacheRoot, `${name}-latest.json`);
  const cached = readJson(metadataPath);
  let version = stableVersion(cached?.version) ? cached.version : null;
  let online = false;
  const age = now - cached?.checkedAt;
  if (!version || !Number.isFinite(age) || age < 0 || age >= CHECK_INTERVAL) {
    try {
      const latest = await fetchVersion();
      if (!stableVersion(latest)) return null;
      version = latest;
      online = true;
      try {
        mkdirSync(cacheRoot, { recursive: true, mode: 0o700 });
        writeFileSync(metadataPath, JSON.stringify({ version, checkedAt: now }), { mode: 0o600 });
      } catch {
        /* Read-only home: keep using the installed runtime. */
      }
    } catch {
      /* Offline: a previously downloaded newer runtime is usable. */
    }
  } else {
    online = true;
  }
  if (!version || !newer(version, current)) return null;
  const destination = join(cacheRoot, `${name}-${version}-node${process.versions.node}`);
  const existing = installedEntry(destination, packageName, version);
  if (existing) return existing;
  if (!online) return null;
  // A failed download should not add a 30-second retry to every subsequent
  // command while offline. Retry when the next hourly registry check is due.
  const failureAge = now - cached?.failedAt;
  if (Number.isFinite(failureAge) && failureAge >= 0 && failureAge < CHECK_INTERVAL) return null;

  let staging;
  try {
    mkdirSync(cacheRoot, { recursive: true, mode: 0o700 });
    staging = mkdtempSync(join(cacheRoot, `${name}-${version}.install-`));
    if (
      !(await install(packageName, version, staging)) ||
      !installedEntry(staging, packageName, version)
    ) {
      writeFileSync(metadataPath, JSON.stringify({ version, checkedAt: now, failedAt: now }), {
        mode: 0o600,
      });
      return null;
    }
    try {
      renameSync(staging, destination);
    } catch {
      // Another process may have finished this same version in the meantime.
      if (!installedEntry(destination, packageName, version)) return null;
    }
    return installedEntry(destination, packageName, version);
  } catch {
    return null;
  } finally {
    if (staging) {
      try {
        rmSync(staging, { recursive: true, force: true });
      } catch {
        /* Best-effort cleanup. */
      }
    }
  }
}

export async function runLatest(packageName, entryUrl) {
  const root = fileURLToPath(new URL("../", entryUrl));
  const entry = await resolveLatestRuntime(packageName, root);
  if (!entry) return false;
  const message = `Fillo: using the latest downloaded ${packageName}.`;
  process.stderr.write(
    packageName === "@usefillo/cli" && process.argv.includes("--json")
      ? `${JSON.stringify({ status: "runtime_updated", package: packageName, message })}\n`
      : `${message}\n`,
  );
  const child = spawn(process.execPath, [entry, ...process.argv.slice(2)], {
    stdio: "inherit",
    env: { ...process.env, FILLO_RUNTIME_UPDATED: "1" },
  });
  const forwardInt = () => child.kill("SIGINT");
  const forwardTerm = () => child.kill("SIGTERM");
  process.on("SIGINT", forwardInt);
  process.on("SIGTERM", forwardTerm);
  let started = false;
  child.once("spawn", () => {
    started = true;
  });
  try {
    const result = await new Promise((resolve) => {
      child.once("error", () => resolve(started ? 1 : null));
      child.once("exit", (code, signal) => resolve(code ?? 128 + (constants.signals[signal] ?? 1)));
    });
    // A spawn failure happened before the command could execute, so fallback
    // is safe. Never replay a command that ran and returned a nonzero status.
    if (result === null) return false;
    process.exitCode = result;
    return true;
  } finally {
    process.removeListener("SIGINT", forwardInt);
    process.removeListener("SIGTERM", forwardTerm);
  }
}
