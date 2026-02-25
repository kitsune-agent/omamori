import { describe, it, expect } from "vitest";
import { calculateBudget, calculateGrade } from "../src/budget.ts";
import type { MCPServerEntry } from "../src/parsers/mcp-config.ts";
import type { ContextFileResult } from "../src/parsers/context-files.ts";

describe("calculateGrade", () => {
  it("gives A+ for 90-100% available", () => {
    expect(calculateGrade(95)).toBe("A+");
    expect(calculateGrade(90)).toBe("A+");
    expect(calculateGrade(100)).toBe("A+");
  });

  it("gives A for 80-89% available", () => {
    expect(calculateGrade(85)).toBe("A");
    expect(calculateGrade(80)).toBe("A");
    expect(calculateGrade(89.9)).toBe("A");
  });

  it("gives B for 70-79% available", () => {
    expect(calculateGrade(75)).toBe("B");
    expect(calculateGrade(70)).toBe("B");
  });

  it("gives C for 50-69% available", () => {
    expect(calculateGrade(60)).toBe("C");
    expect(calculateGrade(50)).toBe("C");
  });

  it("gives D for 30-49% available", () => {
    expect(calculateGrade(40)).toBe("D");
    expect(calculateGrade(30)).toBe("D");
  });

  it("gives F for <30% available", () => {
    expect(calculateGrade(20)).toBe("F");
    expect(calculateGrade(0)).toBe("F");
    expect(calculateGrade(29.9)).toBe("F");
  });
});

describe("calculateBudget", () => {
  const mockServer = (name: string, tokenCost: number, toolCount: number): MCPServerEntry => ({
    name,
    tokenCost,
    toolCount,
    estimated: true,
    configTokens: 50,
  });

  const mockContextFile = (fileName: string, tokenCount: number): ContextFileResult => ({
    filePath: `/test/${fileName}`,
    fileName,
    fileType: "other",
    tokenCount,
    fileSize: tokenCount * 4,
    lineCount: Math.ceil(tokenCount / 10),
  });

  it("calculates basic budget with servers", () => {
    const report = calculateBudget({
      servers: [
        mockServer("github", 55_200, 93),
        mockServer("postgres", 3_200, 8),
      ],
    });

    expect(report.totalOverhead).toBe(55_200 + 3_200);
    expect(report.contextWindow).toBe(200_000);
    expect(report.availableTokens).toBe(200_000 - 55_200 - 3_200);
    expect(report.grade).toBeDefined();
  });

  it("includes context files in budget", () => {
    const report = calculateBudget({
      contextFiles: [
        mockContextFile("AGENTS.md", 2_000),
        mockContextFile("CLAUDE.md", 1_500),
      ],
    });

    expect(report.totalOverhead).toBe(3_500);
    expect(report.contextItems).toHaveLength(2);
  });

  it("sorts items by token count descending", () => {
    const report = calculateBudget({
      servers: [
        mockServer("small", 1_000, 2),
        mockServer("large", 50_000, 80),
        mockServer("medium", 5_000, 10),
      ],
    });

    expect(report.items[0]!.name).toBe("large");
    expect(report.items[1]!.name).toBe("medium");
    expect(report.items[2]!.name).toBe("small");
  });

  it("uses specified model for context window", () => {
    const report = calculateBudget({
      servers: [mockServer("test", 10_000, 5)],
      modelId: "gpt-4o",
    });

    expect(report.contextWindow).toBe(128_000);
    expect(report.modelName).toBe("GPT-4o");
  });

  it("calculates correct percentages", () => {
    const report = calculateBudget({
      servers: [mockServer("test", 40_000, 20)],
      modelId: "claude-4-sonnet", // 200K context
    });

    expect(report.overheadPercentage).toBeCloseTo(20, 0);
    expect(report.availablePercentage).toBeCloseTo(80, 0);
  });

  it("gives F grade for extremely heavy config", () => {
    const report = calculateBudget({
      servers: [
        mockServer("github", 55_200, 93),
        mockServer("ms-graph", 28_000, 70),
        mockServer("slack", 7_200, 18),
        mockServer("k8s", 8_000, 20),
        mockServer("playwright", 6_000, 15),
        mockServer("notion", 8_000, 20),
        mockServer("linear", 10_000, 25),
        mockServer("sentry", 4_800, 12),
        mockServer("docker", 5_600, 14),
        mockServer("redis", 4_000, 10),
        mockServer("mysql", 3_200, 8),
      ],
      modelId: "gpt-4o", // 128K context
    });

    // Total: ~140K on a 128K window
    expect(report.grade).toBe("F");
  });

  it("gives A+ grade for light config", () => {
    const report = calculateBudget({
      servers: [mockServer("brave-search", 800, 2)],
      contextFiles: [mockContextFile("CLAUDE.md", 500)],
    });

    // 1300 / 200000 = 0.65% overhead
    expect(report.grade).toBe("A+");
  });

  it("handles empty input", () => {
    const report = calculateBudget({});

    expect(report.totalOverhead).toBe(0);
    expect(report.availableTokens).toBe(200_000);
    expect(report.grade).toBe("A+");
  });

  it("clamps available tokens to 0 minimum", () => {
    const report = calculateBudget({
      servers: [mockServer("massive", 250_000, 500)],
    });

    expect(report.availableTokens).toBe(0);
    expect(report.grade).toBe("F");
  });

  it("separates tool and context items", () => {
    const report = calculateBudget({
      servers: [mockServer("github", 55_200, 93)],
      contextFiles: [mockContextFile("AGENTS.md", 2_000)],
    });

    expect(report.toolItems).toHaveLength(1);
    expect(report.contextItems).toHaveLength(1);
    expect(report.items).toHaveLength(2);
  });
});
