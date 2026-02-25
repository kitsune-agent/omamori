/**
 * Parse MCP configuration files from various sources:
 * - Claude Desktop: ~/.config/claude/claude_desktop_config.json
 * - Cursor: .cursor/mcp.json
 * - VS Code: .vscode/settings.json (mcp section)
 * - Generic MCP config JSON
 */

import { readFile } from "fs/promises";
import { identifyServer, getKnownServer, type KnownServer } from "../db/servers.ts";
import { countTokens } from "../tokenizer.ts";

export interface MCPServerEntry {
  /** Name as it appears in the config */
  name: string;
  /** Command used to start the server */
  command?: string;
  /** Args passed to the command */
  args?: string[];
  /** Matched known server key, if any */
  knownServerKey?: string;
  /** Known server info, if matched */
  knownServer?: KnownServer;
  /** Estimated token cost */
  tokenCost: number;
  /** Number of tools */
  toolCount: number;
  /** Whether this is an estimate from the known DB or measured */
  estimated: boolean;
  /** Raw config size in tokens (used for unknown servers) */
  configTokens: number;
}

export interface MCPConfigResult {
  /** Path to the config file */
  filePath: string;
  /** Type of config detected */
  configType: "claude-desktop" | "cursor" | "vscode" | "generic";
  /** Parsed MCP server entries */
  servers: MCPServerEntry[];
  /** Total token cost of all servers */
  totalTokens: number;
  /** Total tool count */
  totalTools: number;
}

interface MCPServerConfig {
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  [key: string]: unknown;
}

/**
 * Parse an MCP configuration file and return server entries with token estimates.
 */
export async function parseMCPConfig(filePath: string): Promise<MCPConfigResult> {
  const content = await readFile(filePath, "utf-8");
  const json = JSON.parse(content);

  const configType = detectConfigType(filePath, json);
  const serversMap = extractServers(json, configType);

  const servers: MCPServerEntry[] = [];

  for (const [name, config] of Object.entries(serversMap)) {
    const entry = buildServerEntry(name, config);
    servers.push(entry);
  }

  return {
    filePath,
    configType,
    servers,
    totalTokens: servers.reduce((sum, s) => sum + s.tokenCost, 0),
    totalTools: servers.reduce((sum, s) => sum + s.toolCount, 0),
  };
}

function detectConfigType(
  filePath: string,
  json: Record<string, unknown>,
): MCPConfigResult["configType"] {
  const lowerPath = filePath.toLowerCase();

  if (lowerPath.includes("claude") && lowerPath.endsWith(".json")) {
    return "claude-desktop";
  }
  if (lowerPath.includes(".cursor")) {
    return "cursor";
  }
  if (lowerPath.includes(".vscode") || lowerPath.includes("settings.json")) {
    // Check if it has VS Code MCP structure
    if ("mcp" in json || "mcp.servers" in json) {
      return "vscode";
    }
  }
  if ("mcpServers" in json || "servers" in json) {
    return "generic";
  }

  return "generic";
}

function extractServers(
  json: Record<string, unknown>,
  configType: MCPConfigResult["configType"],
): Record<string, MCPServerConfig> {
  switch (configType) {
    case "claude-desktop":
      // Claude Desktop: { mcpServers: { name: { command, args, env } } }
      return (json.mcpServers as Record<string, MCPServerConfig>) ?? {};

    case "cursor":
      // Cursor: { mcpServers: { name: { command, args } } }
      return (json.mcpServers as Record<string, MCPServerConfig>) ?? {};

    case "vscode": {
      // VS Code: { mcp: { servers: { name: { command, args } } } }
      const mcp = json.mcp as Record<string, unknown> | undefined;
      if (mcp && typeof mcp === "object" && "servers" in mcp) {
        return mcp.servers as Record<string, MCPServerConfig>;
      }
      // Alternative: flat mcp.servers at top level
      return {};
    }

    case "generic":
      // Try common shapes
      if (json.mcpServers) return json.mcpServers as Record<string, MCPServerConfig>;
      if (json.servers) return json.servers as Record<string, MCPServerConfig>;
      return {};
  }
}

function buildServerEntry(name: string, config: MCPServerConfig): MCPServerEntry {
  const command = config.command ?? "";
  const args = config.args ?? [];

  // Try to identify from known database
  const knownKey = identifyServer(command, args);
  const known = knownKey ? getKnownServer(knownKey) : undefined;

  // Calculate raw config token count (for unknown servers)
  const configTokens = countTokens(JSON.stringify(config, null, 2));

  if (known) {
    return {
      name,
      command,
      args,
      knownServerKey: knownKey,
      knownServer: known,
      tokenCost: known.tokenCost,
      toolCount: known.toolCount,
      estimated: true,
      configTokens,
    };
  }

  // Unknown server: estimate based on config size
  // A reasonable heuristic: unknown MCP servers average ~5 tools, ~2000 tokens
  // But if the config is complex, might have more
  const estimatedTokens = Math.max(2_000, configTokens * 10);
  const estimatedTools = 5;

  return {
    name,
    command,
    args,
    tokenCost: estimatedTokens,
    toolCount: estimatedTools,
    estimated: true,
    configTokens,
  };
}
