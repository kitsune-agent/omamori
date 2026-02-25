/**
 * Parse raw tool definition JSON files.
 * These can be:
 * - A single tool definition
 * - An array of tool definitions
 * - An MCP tools/list response
 * - A directory of JSON files each containing tool definitions
 */

import { readFile, readdir, stat } from "fs/promises";
import { join, basename } from "path";
import { countTokensInJSON } from "../tokenizer.ts";

export interface ToolDefinition {
  name: string;
  description?: string;
  inputSchema?: unknown;
  [key: string]: unknown;
}

export interface ToolSchemaResult {
  /** Path to the file or directory */
  filePath: string;
  /** Display name */
  name: string;
  /** Individual tool definitions found */
  tools: ToolDefinition[];
  /** Total token cost of all tool definitions */
  tokenCount: number;
  /** Number of tools */
  toolCount: number;
}

/**
 * Parse a tool schema file or directory.
 */
export async function parseToolSchema(filePath: string): Promise<ToolSchemaResult> {
  const info = await stat(filePath);

  if (info.isDirectory()) {
    return parseToolDirectory(filePath);
  }

  return parseToolFile(filePath);
}

async function parseToolFile(filePath: string): Promise<ToolSchemaResult> {
  const content = await readFile(filePath, "utf-8");
  const json = JSON.parse(content);

  const tools = extractTools(json);
  const tokenCount = countTokensInJSON(tools);

  return {
    filePath,
    name: basename(filePath),
    tools,
    tokenCount,
    toolCount: tools.length,
  };
}

async function parseToolDirectory(dirPath: string): Promise<ToolSchemaResult> {
  const entries = await readdir(dirPath);
  const allTools: ToolDefinition[] = [];

  for (const entry of entries) {
    if (!entry.endsWith(".json")) continue;

    const fullPath = join(dirPath, entry);
    const info = await stat(fullPath);
    if (!info.isFile()) continue;

    try {
      const content = await readFile(fullPath, "utf-8");
      const json = JSON.parse(content);
      const tools = extractTools(json);
      allTools.push(...tools);
    } catch {
      // Skip files that aren't valid JSON tool definitions
    }
  }

  const tokenCount = countTokensInJSON(allTools);

  return {
    filePath: dirPath,
    name: basename(dirPath),
    tools: allTools,
    tokenCount,
    toolCount: allTools.length,
  };
}

/**
 * Extract tool definitions from various JSON shapes.
 */
function extractTools(json: unknown): ToolDefinition[] {
  if (!json || typeof json !== "object") return [];

  // Array of tools
  if (Array.isArray(json)) {
    return json.filter(isToolDefinition);
  }

  const obj = json as Record<string, unknown>;

  // MCP tools/list response: { tools: [...] }
  if (Array.isArray(obj.tools)) {
    return obj.tools.filter(isToolDefinition);
  }

  // Anthropic API format: { tools: [...] } with type field
  if (Array.isArray(obj.tools)) {
    return obj.tools.filter(isToolDefinition);
  }

  // Single tool definition
  if (isToolDefinition(obj)) {
    return [obj as ToolDefinition];
  }

  return [];
}

function isToolDefinition(obj: unknown): obj is ToolDefinition {
  if (!obj || typeof obj !== "object") return false;
  const record = obj as Record<string, unknown>;
  return typeof record.name === "string";
}
