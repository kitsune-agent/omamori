import { describe, it, expect } from "vitest";
import { parseContextFile, isContextFile, detectContextFileType } from "../../src/parsers/context-files.ts";
import { join } from "path";

const FIXTURES = join(import.meta.dirname, "../fixtures");

describe("isContextFile", () => {
  it("recognizes AGENTS.md", () => {
    expect(isContextFile("AGENTS.md")).toBe(true);
  });

  it("recognizes CLAUDE.md", () => {
    expect(isContextFile("CLAUDE.md")).toBe(true);
  });

  it("recognizes .cursorrules", () => {
    expect(isContextFile(".cursorrules")).toBe(true);
  });

  it("does not match random files", () => {
    expect(isContextFile("package.json")).toBe(false);
    expect(isContextFile("index.ts")).toBe(false);
    expect(isContextFile("README.md")).toBe(false);
  });
});

describe("detectContextFileType", () => {
  it("detects agents-md type", () => {
    expect(detectContextFileType("AGENTS.md")).toBe("agents-md");
  });

  it("detects claude-md type", () => {
    expect(detectContextFileType("CLAUDE.md")).toBe("claude-md");
  });

  it("detects cursorrules type", () => {
    expect(detectContextFileType(".cursorrules")).toBe("cursorrules");
  });

  it("returns other for unknown files", () => {
    expect(detectContextFileType("something.md")).toBe("other");
  });
});

describe("parseContextFile", () => {
  it("parses AGENTS.md", async () => {
    const result = await parseContextFile(join(FIXTURES, "AGENTS.md"));

    expect(result.fileName).toBe("AGENTS.md");
    expect(result.fileType).toBe("agents-md");
    expect(result.tokenCount).toBeGreaterThan(0);
    expect(result.fileSize).toBeGreaterThan(0);
    expect(result.lineCount).toBeGreaterThan(0);
  });

  it("parses CLAUDE.md", async () => {
    const result = await parseContextFile(join(FIXTURES, "CLAUDE.md"));

    expect(result.fileName).toBe("CLAUDE.md");
    expect(result.fileType).toBe("claude-md");
    expect(result.tokenCount).toBeGreaterThan(0);
  });

  it("parses .cursorrules", async () => {
    const result = await parseContextFile(join(FIXTURES, ".cursorrules"));

    expect(result.fileName).toBe(".cursorrules");
    expect(result.fileType).toBe("cursorrules");
    expect(result.tokenCount).toBeGreaterThan(0);
  });

  it("AGENTS.md has more tokens than .cursorrules", async () => {
    const agents = await parseContextFile(join(FIXTURES, "AGENTS.md"));
    const cursorrules = await parseContextFile(join(FIXTURES, ".cursorrules"));

    expect(agents.tokenCount).toBeGreaterThan(cursorrules.tokenCount);
  });
});
