export type AgentPackage = "@usefillo/cli" | "@usefillo/mcp";
export function runLatest(packageName: AgentPackage, entryUrl: string): Promise<boolean>;
