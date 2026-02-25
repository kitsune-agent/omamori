/**
 * Terminal output formatting.
 * Produces beautiful, colorful budget reports with Unicode art.
 */

import type { BudgetReport, BudgetItem, Grade } from "./budget.ts";
import type { Recommendation } from "./recommender.ts";

// ANSI color codes
const c = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
  yellow: "\x1b[33m",
  blue: "\x1b[34m",
  magenta: "\x1b[35m",
  cyan: "\x1b[36m",
  white: "\x1b[37m",
  gray: "\x1b[90m",
  bgRed: "\x1b[41m",
  bgGreen: "\x1b[42m",
  bgYellow: "\x1b[43m",
};

const BAR_WIDTH = 20;
const NAME_WIDTH = 22;

/**
 * Format a number with commas: 55200 -> "55,200"
 */
function formatNumber(n: number): string {
  return n.toLocaleString("en-US");
}

/**
 * Create a progress bar with filled and empty blocks.
 */
function makeBar(percentage: number): string {
  const filled = Math.round((percentage / 100) * BAR_WIDTH);
  const empty = BAR_WIDTH - filled;
  return "█".repeat(filled) + "░".repeat(empty);
}

/**
 * Get color for a percentage (higher = more concerning).
 */
function percentColor(percentage: number): string {
  if (percentage >= 20) return c.red;
  if (percentage >= 10) return c.yellow;
  if (percentage >= 5) return c.cyan;
  return c.green;
}

/**
 * Get color for a grade.
 */
function gradeColor(grade: Grade): string {
  switch (grade) {
    case "A+":
    case "A":
      return c.green;
    case "B":
      return c.cyan;
    case "C":
      return c.yellow;
    case "D":
      return c.red;
    case "F":
      return c.bgRed + c.white;
  }
}

/**
 * Format a budget item as a line in the report.
 */
function formatItem(item: BudgetItem): string {
  const name = item.name.padEnd(NAME_WIDTH);
  const tokens = `${formatNumber(item.tokenCount)} tokens`.padStart(15);
  const bar = makeBar(item.percentage);
  const pct = `${item.percentage.toFixed(1)}%`.padStart(6);
  const color = percentColor(item.percentage);
  const est = item.estimated ? `${c.dim} ~${c.reset}` : "  ";

  return `  ${c.bold}${name}${c.reset} ${tokens}  ${color}${bar}${c.reset} ${pct}${est}`;
}

/**
 * Format the full budget report as a string for terminal output.
 */
export function formatReport(report: BudgetReport, recommendations: Recommendation[]): string {
  const lines: string[] = [];

  // Header
  lines.push("");
  lines.push(`  ${c.bold}${c.magenta}お守り${c.reset} ${c.bold}omamori${c.reset} ${c.dim}— Context Budget Report${c.reset}`);
  lines.push(`  ${c.dim}${"─".repeat(50)}${c.reset}`);
  lines.push("");

  // Context window info
  lines.push(`  ${c.dim}Context Window:${c.reset}  ${c.bold}${formatNumber(report.contextWindow)}${c.reset} tokens ${c.dim}(${report.modelName})${c.reset}`);
  lines.push("");

  // Tool definitions section
  if (report.toolItems.length > 0) {
    lines.push(`  ${c.bold}Tool Definitions${c.reset}`);
    lines.push(`  ${c.dim}${"─".repeat(16)}${c.reset}`);
    for (const item of report.toolItems) {
      lines.push(formatItem(item));
    }
    lines.push("");
  }

  // Context files section
  if (report.contextItems.length > 0) {
    lines.push(`  ${c.bold}Context Files${c.reset}`);
    lines.push(`  ${c.dim}${"─".repeat(13)}${c.reset}`);
    for (const item of report.contextItems) {
      lines.push(formatItem(item));
    }
    lines.push("");
  }

  // Summary
  lines.push(`  ${c.bold}Summary${c.reset}`);
  lines.push(`  ${c.dim}${"─".repeat(7)}${c.reset}`);

  const overheadColor = report.overheadPercentage > 50 ? c.red : report.overheadPercentage > 30 ? c.yellow : c.white;
  const availColor = report.availablePercentage < 30 ? c.red : report.availablePercentage < 50 ? c.yellow : c.green;

  lines.push(
    `  ${c.dim}Total overhead:${c.reset}     ${overheadColor}${formatNumber(report.totalOverhead)}${c.reset} tokens  ${c.dim}(${report.overheadPercentage.toFixed(1)}%)${c.reset}`,
  );
  lines.push(
    `  ${c.dim}Available for work:${c.reset} ${availColor}${formatNumber(report.availableTokens)}${c.reset} tokens ${c.dim}(${report.availablePercentage.toFixed(1)}%)${c.reset}`,
  );
  lines.push("");

  // Recommendations
  if (recommendations.length > 0) {
    for (const rec of recommendations) {
      const icon = rec.severity === "critical" ? `${c.red}✖${c.reset}` : `${c.yellow}⚠${c.reset}`;
      lines.push(`  ${icon}  ${rec.message}`);
      if (rec.alternative) {
        lines.push(`     ${c.dim}→ Consider: ${rec.alternative}${c.reset}`);
      }
    }
    lines.push("");
  }

  // Grade
  const gc = gradeColor(report.grade);
  lines.push(
    `  ${c.bold}Grade: ${gc}${report.grade}${c.reset} ${c.dim}(${report.availablePercentage.toFixed(0)}% available)${c.reset}`,
  );
  lines.push(`  ${c.dim}${"─".repeat(50)}${c.reset}`);
  lines.push("");

  return lines.join("\n");
}

/**
 * Format the report as JSON for machine-readable output.
 */
export function formatReportJSON(report: BudgetReport, recommendations: Recommendation[]): string {
  return JSON.stringify(
    {
      model: {
        id: report.modelId,
        name: report.modelName,
        contextWindow: report.contextWindow,
      },
      items: report.items.map((item) => ({
        name: item.name,
        category: item.category,
        tokenCount: item.tokenCount,
        percentage: Math.round(item.percentage * 10) / 10,
        estimated: item.estimated,
      })),
      summary: {
        totalOverhead: report.totalOverhead,
        overheadPercentage: Math.round(report.overheadPercentage * 10) / 10,
        availableTokens: report.availableTokens,
        availablePercentage: Math.round(report.availablePercentage * 10) / 10,
        grade: report.grade,
      },
      recommendations: recommendations.map((rec) => ({
        item: rec.itemName,
        severity: rec.severity,
        message: rec.message,
        alternative: rec.alternative,
        estimatedSavings: rec.estimatedSavings,
      })),
    },
    null,
    2,
  );
}
