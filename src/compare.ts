/**
 * Compare two configurations side-by-side.
 */

import type { BudgetReport, BudgetItem, Grade } from "./budget.ts";
import type { Recommendation } from "./recommender.ts";

export interface CompareResult {
  before: BudgetReport;
  after: BudgetReport;
  /** Items added in the 'after' config */
  added: BudgetItem[];
  /** Items removed from the 'before' config */
  removed: BudgetItem[];
  /** Items present in both but changed */
  changed: Array<{ name: string; before: BudgetItem; after: BudgetItem; diff: number }>;
  /** Net token difference (positive = more overhead) */
  tokenDiff: number;
  /** Grade change */
  gradeBefore: Grade;
  gradeAfter: Grade;
}

/**
 * Compare two budget reports.
 */
export function compareBudgets(before: BudgetReport, after: BudgetReport): CompareResult {
  const beforeMap = new Map(before.items.map((i) => [i.name, i]));
  const afterMap = new Map(after.items.map((i) => [i.name, i]));

  const added: BudgetItem[] = [];
  const removed: BudgetItem[] = [];
  const changed: CompareResult["changed"] = [];

  // Find added and changed items
  for (const [name, afterItem] of afterMap) {
    const beforeItem = beforeMap.get(name);
    if (!beforeItem) {
      added.push(afterItem);
    } else if (beforeItem.tokenCount !== afterItem.tokenCount) {
      changed.push({
        name,
        before: beforeItem,
        after: afterItem,
        diff: afterItem.tokenCount - beforeItem.tokenCount,
      });
    }
  }

  // Find removed items
  for (const [name, beforeItem] of beforeMap) {
    if (!afterMap.has(name)) {
      removed.push(beforeItem);
    }
  }

  return {
    before,
    after,
    added,
    removed,
    changed,
    tokenDiff: after.totalOverhead - before.totalOverhead,
    gradeBefore: before.grade,
    gradeAfter: after.grade,
  };
}

// ANSI color codes
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  cyan: "\x1b[36m",
  magenta: "\x1b[35m",
};

function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

/**
 * Format a comparison result for terminal output.
 */
export function formatComparison(result: CompareResult): string {
  const lines: string[] = [];

  lines.push("");
  lines.push(`  ${c.bold}${c.magenta}お守り${c.reset} ${c.bold}omamori${c.reset} ${c.dim}— Config Comparison${c.reset}`);
  lines.push(`  ${c.dim}${"─".repeat(50)}${c.reset}`);
  lines.push("");

  // Added items
  if (result.added.length > 0) {
    lines.push(`  ${c.bold}${c.green}+ Added${c.reset}`);
    for (const item of result.added) {
      lines.push(`    ${c.green}+ ${item.name}${c.reset}  ${formatNumber(item.tokenCount)} tokens`);
    }
    lines.push("");
  }

  // Removed items
  if (result.removed.length > 0) {
    lines.push(`  ${c.bold}${c.red}- Removed${c.reset}`);
    for (const item of result.removed) {
      lines.push(`    ${c.red}- ${item.name}${c.reset}  ${formatNumber(item.tokenCount)} tokens`);
    }
    lines.push("");
  }

  // Changed items
  if (result.changed.length > 0) {
    lines.push(`  ${c.bold}${c.yellow}~ Changed${c.reset}`);
    for (const change of result.changed) {
      const sign = change.diff > 0 ? "+" : "";
      const color = change.diff > 0 ? c.red : c.green;
      lines.push(
        `    ${c.yellow}~ ${change.name}${c.reset}  ${formatNumber(change.before.tokenCount)} → ${formatNumber(change.after.tokenCount)} ${color}(${sign}${formatNumber(change.diff)})${c.reset}`,
      );
    }
    lines.push("");
  }

  // Summary
  const sign = result.tokenDiff > 0 ? "+" : "";
  const diffColor = result.tokenDiff > 0 ? c.red : result.tokenDiff < 0 ? c.green : c.dim;

  lines.push(`  ${c.bold}Net change:${c.reset} ${diffColor}${sign}${formatNumber(result.tokenDiff)} tokens${c.reset}`);
  lines.push(`  ${c.bold}Grade:${c.reset} ${result.gradeBefore} → ${result.gradeAfter}`);
  lines.push(`  ${c.dim}${"─".repeat(50)}${c.reset}`);
  lines.push("");

  return lines.join("\n");
}

/**
 * Format comparison as JSON.
 */
export function formatComparisonJSON(result: CompareResult): string {
  return JSON.stringify(
    {
      added: result.added.map((i) => ({ name: i.name, tokenCount: i.tokenCount })),
      removed: result.removed.map((i) => ({ name: i.name, tokenCount: i.tokenCount })),
      changed: result.changed.map((ch) => ({
        name: ch.name,
        before: ch.before.tokenCount,
        after: ch.after.tokenCount,
        diff: ch.diff,
      })),
      tokenDiff: result.tokenDiff,
      gradeBefore: result.gradeBefore,
      gradeAfter: result.gradeAfter,
    },
    null,
    2,
  );
}
