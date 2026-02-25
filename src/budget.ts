/**
 * Budget calculation and grading system.
 * Takes scan results and produces a budget report with grades.
 */

import type { MCPServerEntry } from "./parsers/mcp-config.ts";
import type { ContextFileResult } from "./parsers/context-files.ts";
import type { ToolSchemaResult } from "./parsers/tool-schema.ts";
import { getContextWindow, getModelInfo, DEFAULT_MODEL } from "./db/models.ts";

export interface BudgetItem {
  name: string;
  category: "tool" | "context-file" | "tool-schema";
  tokenCount: number;
  percentage: number;
  estimated: boolean;
}

export type Grade = "A+" | "A" | "B" | "C" | "D" | "F";

export interface BudgetReport {
  /** Model used for context window size */
  modelId: string;
  modelName: string;
  /** Total context window size */
  contextWindow: number;
  /** Individual budget items */
  items: BudgetItem[];
  /** Tool definition items only */
  toolItems: BudgetItem[];
  /** Context file items only */
  contextItems: BudgetItem[];
  /** Total overhead tokens */
  totalOverhead: number;
  /** Percentage of context used by overhead */
  overheadPercentage: number;
  /** Tokens available for actual work */
  availableTokens: number;
  /** Percentage available for work */
  availablePercentage: number;
  /** Grade based on available percentage */
  grade: Grade;
}

export interface BudgetInput {
  servers?: MCPServerEntry[];
  contextFiles?: ContextFileResult[];
  toolSchemas?: ToolSchemaResult[];
  modelId?: string;
}

/**
 * Calculate a budget report from scan results.
 */
export function calculateBudget(input: BudgetInput): BudgetReport {
  const modelId = input.modelId ?? DEFAULT_MODEL;
  const modelInfo = getModelInfo(modelId);
  const contextWindow = getContextWindow(modelId);

  const items: BudgetItem[] = [];

  // Add MCP server entries
  for (const server of input.servers ?? []) {
    items.push({
      name: server.knownServer?.name ?? server.name,
      category: "tool",
      tokenCount: server.tokenCost,
      percentage: (server.tokenCost / contextWindow) * 100,
      estimated: server.estimated,
    });
  }

  // Add tool schema entries
  for (const schema of input.toolSchemas ?? []) {
    items.push({
      name: schema.name,
      category: "tool-schema",
      tokenCount: schema.tokenCount,
      percentage: (schema.tokenCount / contextWindow) * 100,
      estimated: false,
    });
  }

  // Add context file entries
  for (const file of input.contextFiles ?? []) {
    items.push({
      name: file.fileName,
      category: "context-file",
      tokenCount: file.tokenCount,
      percentage: (file.tokenCount / contextWindow) * 100,
      estimated: false,
    });
  }

  // Sort by token count descending
  items.sort((a, b) => b.tokenCount - a.tokenCount);

  const totalOverhead = items.reduce((sum, item) => sum + item.tokenCount, 0);
  const overheadPercentage = (totalOverhead / contextWindow) * 100;
  const availableTokens = Math.max(0, contextWindow - totalOverhead);
  const availablePercentage = (availableTokens / contextWindow) * 100;

  return {
    modelId,
    modelName: modelInfo?.name ?? modelId,
    contextWindow,
    items,
    toolItems: items.filter((i) => i.category === "tool" || i.category === "tool-schema"),
    contextItems: items.filter((i) => i.category === "context-file"),
    totalOverhead,
    overheadPercentage,
    availableTokens,
    availablePercentage,
    grade: calculateGrade(availablePercentage),
  };
}

/**
 * Grade system:
 * - A+ (90-100% available): Minimal overhead, great setup
 * - A  (80-89%): Lean tooling, well optimized
 * - B  (70-79%): Reasonable, some room to optimize
 * - C  (50-69%): Heavy tooling, consider consolidation
 * - D  (30-49%): Context-starved, agent will struggle
 * - F  (<30%): Critical — more context on tools than on work
 */
export function calculateGrade(availablePercentage: number): Grade {
  if (availablePercentage >= 90) return "A+";
  if (availablePercentage >= 80) return "A";
  if (availablePercentage >= 70) return "B";
  if (availablePercentage >= 50) return "C";
  if (availablePercentage >= 30) return "D";
  return "F";
}
