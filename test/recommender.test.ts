import { describe, it, expect } from "vitest";
import { generateRecommendations } from "../src/recommender.ts";
import { calculateBudget } from "../src/budget.ts";
import type { MCPServerEntry } from "../src/parsers/mcp-config.ts";

describe("generateRecommendations", () => {
  const mockServer = (name: string, knownName: string, tokenCost: number, toolCount: number): MCPServerEntry => ({
    name: knownName,
    knownServer: { name: knownName, toolCount, tokenCost, packageNames: [], category: "other" },
    tokenCost,
    toolCount,
    estimated: true,
    configTokens: 50,
  });

  it("flags critical items using >20% of context", () => {
    const report = calculateBudget({
      servers: [mockServer("github", "GitHub", 55_200, 93)],
    });

    const recs = generateRecommendations(report);

    const critical = recs.find((r) => r.severity === "critical" && r.itemName === "GitHub");
    expect(critical).toBeDefined();
    expect(critical!.message).toContain("27.6%");
    expect(critical!.alternative).toContain("gh CLI");
  });

  it("flags warning items using >10% of context", () => {
    const report = calculateBudget({
      servers: [mockServer("ms-graph", "Microsoft Graph", 28_000, 70)],
    });

    const recs = generateRecommendations(report);

    const warning = recs.find((r) => r.itemName === "Microsoft Graph");
    expect(warning).toBeDefined();
    expect(warning!.alternative).toContain("REST API");
  });

  it("includes overall warning for C grade", () => {
    const report = calculateBudget({
      servers: [
        mockServer("github", "GitHub", 55_200, 93),
        mockServer("ms-graph", "Microsoft Graph", 28_000, 70),
      ],
    });

    const recs = generateRecommendations(report);
    const overall = recs.find((r) => r.itemName === "Overall");
    expect(overall).toBeDefined();
  });

  it("warns about too many servers", () => {
    const servers = Array.from({ length: 7 }, (_, i) =>
      mockServer(`server-${i}`, `Server ${i}`, 1_000, 2),
    );

    const report = calculateBudget({ servers });
    const recs = generateRecommendations(report);

    const serverCountRec = recs.find((r) => r.itemName === "Server Count");
    expect(serverCountRec).toBeDefined();
    expect(serverCountRec!.message).toContain("7");
  });

  it("returns no recommendations for light configs", () => {
    const report = calculateBudget({
      servers: [mockServer("brave", "Brave Search", 800, 2)],
    });

    const recs = generateRecommendations(report);

    // Should have no critical or warning recs for individual items
    const itemRecs = recs.filter((r) => r.itemName !== "Overall" && r.itemName !== "Server Count");
    expect(itemRecs).toHaveLength(0);
  });

  it("suggests alternatives for known servers", () => {
    const report = calculateBudget({
      servers: [
        mockServer("postgres", "PostgreSQL", 50_000, 8), // inflated for testing threshold
      ],
    });

    const recs = generateRecommendations(report);
    const pgRec = recs.find((r) => r.itemName === "PostgreSQL");
    expect(pgRec).toBeDefined();
    expect(pgRec!.alternative).toContain("psql");
  });
});
