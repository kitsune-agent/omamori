/**
 * Main scanning logic.
 * Orchestrates parsing of various input types and delegates
 * to the appropriate parser.
 */

import { stat, readdir, readFile } from "fs/promises";
import { join, basename, extname } from "path";
import { parseMCPConfig, type MCPConfigResult } from "./parsers/mcp-config.ts";
import { parseContextFile, isContextFile, type ContextFileResult } from "./parsers/context-files.ts";
import { parseToolSchema, type ToolSchemaResult } from "./parsers/tool-schema.ts";
import { calculateBudget, type BudgetReport, type BudgetInput } from "./budget.ts";
import { generateRecommendations, type Recommendation } from "./recommender.ts";

export interface ScanResult {
  mcpConfigs: MCPConfigResult[];
  contextFiles: ContextFileResult[];
  toolSchemas: ToolSchemaResult[];
  report: BudgetReport;
  recommendations: Recommendation[];
}

export interface ScanOptions {
  /** Model ID for context window size */
  modelId?: string;
  /** Scan all known file types in a directory */
  scanAll?: boolean;
}

/** Known MCP config file patterns */
const MCP_CONFIG_PATTERNS = [
  "claude_desktop_config.json",
  "mcp.json",
  "settings.json",
];

/** Context file base names */
const CONTEXT_FILE_NAMES = [
  "AGENTS.md",
  "agents.md",
  "CLAUDE.md",
  "claude.md",
  ".cursorrules",
  ".rules",
  ".windsurfrules",
  "copilot-instructions.md",
];

/**
 * Scan a path (file or directory) and produce a budget report.
 */
export async function scan(paths: string[], options: ScanOptions = {}): Promise<ScanResult> {
  const mcpConfigs: MCPConfigResult[] = [];
  const contextFiles: ContextFileResult[] = [];
  const toolSchemas: ToolSchemaResult[] = [];

  for (const path of paths) {
    const info = await stat(path);

    if (info.isDirectory()) {
      if (options.scanAll) {
        await scanDirectory(path, mcpConfigs, contextFiles, toolSchemas);
      } else {
        // Treat directory as tool schema directory
        const schema = await parseToolSchema(path);
        if (schema.toolCount > 0) {
          toolSchemas.push(schema);
        }
      }
    } else if (info.isFile()) {
      await scanFile(path, mcpConfigs, contextFiles, toolSchemas);
    }
  }

  // Build budget input
  const allServers = mcpConfigs.flatMap((c) => c.servers);
  const budgetInput: BudgetInput = {
    servers: allServers,
    contextFiles,
    toolSchemas,
    modelId: options.modelId,
  };

  const report = calculateBudget(budgetInput);
  const recommendations = generateRecommendations(report);

  return {
    mcpConfigs,
    contextFiles,
    toolSchemas,
    report,
    recommendations,
  };
}

async function scanFile(
  filePath: string,
  mcpConfigs: MCPConfigResult[],
  contextFiles: ContextFileResult[],
  toolSchemas: ToolSchemaResult[],
): Promise<void> {
  const name = basename(filePath);
  const ext = extname(filePath).toLowerCase();

  // Check if it's a context file
  if (isContextFile(name) || ext === ".md") {
    const result = await parseContextFile(filePath);
    contextFiles.push(result);
    return;
  }

  // Check if it's a JSON file
  if (ext === ".json") {
    const classified = await classifyJSONFile(filePath);
    switch (classified) {
      case "mcp-config": {
        const result = await parseMCPConfig(filePath);
        mcpConfigs.push(result);
        break;
      }
      case "tool-schema": {
        const result = await parseToolSchema(filePath);
        if (result.toolCount > 0) {
          toolSchemas.push(result);
        }
        break;
      }
    }
    return;
  }

  // Treat other files as context files (e.g., .cursorrules without extension detection)
  if (name.startsWith(".")) {
    const result = await parseContextFile(filePath);
    contextFiles.push(result);
  }
}

/**
 * Classify a JSON file as either an MCP config or a tool schema.
 */
async function classifyJSONFile(filePath: string): Promise<"mcp-config" | "tool-schema" | "unknown"> {
  try {
    const content = await readFile(filePath, "utf-8");
    const json = JSON.parse(content);

    if (typeof json !== "object" || json === null) return "unknown";

    // MCP config indicators
    if ("mcpServers" in json || "servers" in json) return "mcp-config";
    if ("mcp" in json && typeof json.mcp === "object") return "mcp-config";

    // Tool schema indicators
    if (Array.isArray(json)) {
      if (json.length > 0 && json[0] && typeof json[0] === "object" && "name" in json[0]) {
        return "tool-schema";
      }
    }
    if ("tools" in json && Array.isArray(json.tools)) return "tool-schema";
    if ("name" in json && ("inputSchema" in json || "description" in json)) return "tool-schema";

    return "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * Scan a directory for all known file types.
 */
async function scanDirectory(
  dirPath: string,
  mcpConfigs: MCPConfigResult[],
  contextFiles: ContextFileResult[],
  toolSchemas: ToolSchemaResult[],
): Promise<void> {
  const entries = await readdir(dirPath, { withFileTypes: true });

  for (const entry of entries) {
    const fullPath = join(dirPath, entry.name);

    if (entry.isFile()) {
      // Check for known context files
      if (CONTEXT_FILE_NAMES.includes(entry.name)) {
        const result = await parseContextFile(fullPath);
        contextFiles.push(result);
        continue;
      }

      // Check for known MCP config files
      if (MCP_CONFIG_PATTERNS.includes(entry.name)) {
        try {
          const result = await parseMCPConfig(fullPath);
          if (result.servers.length > 0) {
            mcpConfigs.push(result);
          }
        } catch {
          // Not a valid MCP config, skip
        }
        continue;
      }
    }

    // Recurse into known directories
    if (entry.isDirectory()) {
      const knownDirs = [".cursor", ".vscode", ".github"];
      if (knownDirs.includes(entry.name)) {
        await scanDirectory(fullPath, mcpConfigs, contextFiles, toolSchemas);
      }
    }
  }
}
