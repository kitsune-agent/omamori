/**
 * Recommendations engine.
 * Suggests lighter alternatives for heavy tool configurations.
 */

import type { BudgetItem, BudgetReport } from "./budget.ts";

export interface Recommendation {
  /** The item this recommendation applies to */
  itemName: string;
  /** Severity: info, warning, critical */
  severity: "info" | "warning" | "critical";
  /** The recommendation message */
  message: string;
  /** Suggested alternative, if any */
  alternative?: string;
  /** Estimated token savings */
  estimatedSavings?: number;
}

/** Threshold percentages for generating recommendations */
const WARNING_THRESHOLD = 10; // 10% of context
const CRITICAL_THRESHOLD = 20; // 20% of context

/**
 * Known alternatives for heavy MCP servers.
 * Key is the display name (as matched in BudgetItem.name).
 */
const ALTERNATIVES: Record<string, { alternative: string; reason: string }> = {
  "GitHub": {
    alternative: "gh CLI",
    reason: "gh CLI uses 0 tokens — the model knows it natively",
  },
  "PostgreSQL": {
    alternative: "psql CLI",
    reason: "Direct psql commands are known to the model natively",
  },
  "MySQL": {
    alternative: "mysql CLI",
    reason: "Direct mysql commands are known to the model natively",
  },
  "SQLite": {
    alternative: "sqlite3 CLI",
    reason: "Direct sqlite3 commands are known to the model natively",
  },
  "Filesystem": {
    alternative: "Standard shell commands (ls, cat, find, etc.)",
    reason: "Shell file operations use 0 context tokens",
  },
  "Playwright": {
    alternative: "Puppeteer via shell or a lighter browser tool",
    reason: "Consider if you need all 15 browser automation tools",
  },
  "Puppeteer": {
    alternative: "curl + lighter browser automation",
    reason: "Consider if you need full browser automation",
  },
  "Docker": {
    alternative: "docker CLI",
    reason: "Docker CLI is known to the model natively",
  },
  "Kubernetes": {
    alternative: "kubectl CLI",
    reason: "kubectl commands are known to the model natively",
  },
  "Microsoft Graph": {
    alternative: "Microsoft Graph REST API via curl",
    reason: "70 tool definitions is extreme — use targeted API calls instead",
  },
  "Fetch": {
    alternative: "curl",
    reason: "curl is universally known to models and uses 0 context tokens",
  },
};

/**
 * Generate recommendations for a budget report.
 */
export function generateRecommendations(report: BudgetReport): Recommendation[] {
  const recommendations: Recommendation[] = [];

  // Check each item
  for (const item of report.items) {
    // Critical: item uses >20% of context
    if (item.percentage >= CRITICAL_THRESHOLD) {
      const alt = ALTERNATIVES[item.name];
      recommendations.push({
        itemName: item.name,
        severity: "critical",
        message: `${item.name} uses ${item.percentage.toFixed(1)}% of your context alone`,
        alternative: alt
          ? `${alt.alternative} (${alt.reason})`
          : "Consider a lighter alternative or reducing tool count",
        estimatedSavings: item.tokenCount,
      });
    }
    // Warning: item uses >10% of context
    else if (item.percentage >= WARNING_THRESHOLD) {
      const alt = ALTERNATIVES[item.name];
      recommendations.push({
        itemName: item.name,
        severity: "warning",
        message: `${item.name} uses ${item.percentage.toFixed(1)}% of your context`,
        alternative: alt
          ? `${alt.alternative} (${alt.reason})`
          : undefined,
        estimatedSavings: alt ? item.tokenCount : undefined,
      });
    }
  }

  // Overall grade-based recommendations
  if (report.grade === "D" || report.grade === "F") {
    recommendations.push({
      itemName: "Overall",
      severity: "critical",
      message: `Only ${report.availablePercentage.toFixed(0)}% of context available — your agent will struggle with complex tasks`,
    });
  } else if (report.grade === "C") {
    recommendations.push({
      itemName: "Overall",
      severity: "warning",
      message: `${report.overheadPercentage.toFixed(0)}% of context consumed by tool definitions — consider consolidating`,
    });
  }

  // Recommendations for having too many servers
  const serverCount = report.toolItems.length;
  if (serverCount > 5) {
    recommendations.push({
      itemName: "Server Count",
      severity: "warning",
      message: `${serverCount} tool sources configured — each adds startup latency and context overhead`,
    });
  }

  return recommendations;
}
