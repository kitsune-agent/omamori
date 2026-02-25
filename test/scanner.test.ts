import { describe, it, expect } from "vitest";
import { scan } from "../src/scanner.ts";
import { join } from "path";

const FIXTURES = join(import.meta.dirname, "fixtures");

describe("scan", () => {
  it("scans a Claude Desktop config file", async () => {
    const result = await scan([join(FIXTURES, "claude-desktop-config.json")]);

    expect(result.mcpConfigs).toHaveLength(1);
    expect(result.report.toolItems.length).toBeGreaterThan(0);
    expect(result.report.totalOverhead).toBeGreaterThan(0);
    expect(result.report.grade).toBeDefined();
  });

  it("scans context files", async () => {
    const result = await scan([
      join(FIXTURES, "AGENTS.md"),
      join(FIXTURES, "CLAUDE.md"),
    ]);

    expect(result.contextFiles).toHaveLength(2);
    expect(result.report.contextItems).toHaveLength(2);
  });

  it("scans tool definition JSON", async () => {
    const result = await scan([join(FIXTURES, "tool-definitions.json")]);

    expect(result.toolSchemas).toHaveLength(1);
    expect(result.toolSchemas[0]!.toolCount).toBe(3);
  });

  it("scans multiple paths at once", async () => {
    const result = await scan([
      join(FIXTURES, "claude-desktop-config.json"),
      join(FIXTURES, "AGENTS.md"),
    ]);

    expect(result.mcpConfigs).toHaveLength(1);
    expect(result.contextFiles).toHaveLength(1);
    expect(result.report.items.length).toBeGreaterThan(0);
  });

  it("scans directory with --all flag", async () => {
    const result = await scan([FIXTURES], { scanAll: true });

    // Should find context files and MCP configs
    expect(result.contextFiles.length + result.mcpConfigs.length).toBeGreaterThan(0);
  });

  it("respects model option", async () => {
    const result = await scan([join(FIXTURES, "claude-desktop-config.json")], {
      modelId: "gpt-4o",
    });

    expect(result.report.contextWindow).toBe(128_000);
    expect(result.report.modelName).toBe("GPT-4o");
  });

  it("generates recommendations for heavy configs", async () => {
    const result = await scan([join(FIXTURES, "heavy-config.json")]);

    expect(result.recommendations.length).toBeGreaterThan(0);
  });

  it("produces JSON-serializable report", async () => {
    const result = await scan([join(FIXTURES, "claude-desktop-config.json")]);

    // Should not throw
    const json = JSON.stringify(result.report);
    const parsed = JSON.parse(json);
    expect(parsed.grade).toBeDefined();
    expect(parsed.totalOverhead).toBeGreaterThan(0);
  });
});
