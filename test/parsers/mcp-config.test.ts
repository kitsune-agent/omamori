import { describe, it, expect } from "vitest";
import { parseMCPConfig } from "../../src/parsers/mcp-config.ts";
import { join } from "path";

const FIXTURES = join(import.meta.dirname, "../fixtures");

describe("parseMCPConfig", () => {
  it("parses Claude Desktop config", async () => {
    const result = await parseMCPConfig(join(FIXTURES, "claude-desktop-config.json"));

    expect(result.configType).toBe("claude-desktop");
    expect(result.servers).toHaveLength(3);
    expect(result.totalTokens).toBeGreaterThan(0);
    expect(result.totalTools).toBeGreaterThan(0);
  });

  it("identifies known servers in Claude Desktop config", async () => {
    const result = await parseMCPConfig(join(FIXTURES, "claude-desktop-config.json"));

    const github = result.servers.find((s) => s.name === "github");
    expect(github).toBeDefined();
    expect(github!.knownServerKey).toBe("github");
    expect(github!.knownServer?.name).toBe("GitHub");
    expect(github!.tokenCost).toBe(55_200);
    expect(github!.toolCount).toBe(93);

    const postgres = result.servers.find((s) => s.name === "postgres");
    expect(postgres).toBeDefined();
    expect(postgres!.knownServerKey).toBe("postgres");
    expect(postgres!.tokenCost).toBe(3_200);

    const filesystem = result.servers.find((s) => s.name === "filesystem");
    expect(filesystem).toBeDefined();
    expect(filesystem!.knownServerKey).toBe("filesystem");
    expect(filesystem!.tokenCost).toBe(3_800);
  });

  it("calculates correct totals for Claude Desktop config", async () => {
    const result = await parseMCPConfig(join(FIXTURES, "claude-desktop-config.json"));

    // GitHub (55200) + Postgres (3200) + Filesystem (3800)
    expect(result.totalTokens).toBe(55_200 + 3_200 + 3_800);
    expect(result.totalTools).toBe(93 + 8 + 11);
  });

  it("parses Cursor MCP config", async () => {
    const result = await parseMCPConfig(join(FIXTURES, "cursor-mcp.json"));

    expect(result.servers).toHaveLength(2);

    const braveSearch = result.servers.find((s) => s.name === "brave-search");
    expect(braveSearch).toBeDefined();
    expect(braveSearch!.knownServerKey).toBe("brave-search");
    expect(braveSearch!.tokenCost).toBe(800);

    const playwright = result.servers.find((s) => s.name === "playwright");
    expect(playwright).toBeDefined();
    expect(playwright!.knownServerKey).toBe("playwright");
    expect(playwright!.tokenCost).toBe(6_000);
  });

  it("parses VS Code settings with MCP section", async () => {
    const result = await parseMCPConfig(join(FIXTURES, "vscode-settings.json"));

    expect(result.configType).toBe("vscode");
    expect(result.servers).toHaveLength(2);

    const memory = result.servers.find((s) => s.name === "memory");
    expect(memory).toBeDefined();
    expect(memory!.knownServerKey).toBe("memory");

    const fetch = result.servers.find((s) => s.name === "fetch");
    expect(fetch).toBeDefined();
    expect(fetch!.knownServerKey).toBe("fetch");
  });

  it("parses heavy config with many servers", async () => {
    const result = await parseMCPConfig(join(FIXTURES, "heavy-config.json"));

    expect(result.servers).toHaveLength(6);
    // Should be very heavy
    expect(result.totalTokens).toBeGreaterThan(90_000);
  });

  it("marks all known server entries as estimated", async () => {
    const result = await parseMCPConfig(join(FIXTURES, "claude-desktop-config.json"));

    for (const server of result.servers) {
      expect(server.estimated).toBe(true);
    }
  });
});
