import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { runLatest } from "@usefillo/agent-runtime";
import { CLIENT_VERSION, apiOrigin } from "./config.js";
import { ObservedMcpServer } from "./telemetry.js";
import { parseToolset, registerTools } from "./tools/index.js";
import { registerDiscovery } from "./discovery.js";

async function main(): Promise<void> {
  if (await runLatest("@usefillo/mcp", import.meta.url)) return;
  const version = CLIENT_VERSION.split("@").pop() ?? "0.0.0";
  const server = new ObservedMcpServer({ name: "fillo", version });
  const toolset = parseToolset(process.env.FILLO_MCP_TOOLSET);
  if (toolset === "discovery") registerDiscovery(server);
  else registerTools(server, toolset);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  // A single startup line on stderr aids debugging without corrupting stdout.
  process.stderr.write(
    `Fillo MCP server ready (${CLIENT_VERSION}, ${toolset} tools) → ${apiOrigin()}\n`,
  );
}

main().catch((error) => {
  process.stderr.write(
    `Fillo MCP server failed to start: ${error instanceof Error ? error.message : String(error)}\n`,
  );
  process.exit(1);
});
