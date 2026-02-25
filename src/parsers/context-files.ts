/**
 * Parse context files (AGENTS.md, CLAUDE.md, .cursorrules, etc.)
 * and calculate their token cost.
 */

import { readFile, stat } from "fs/promises";
import { basename } from "path";
import { countTokens } from "../tokenizer.ts";

export interface ContextFileResult {
  /** Path to the file */
  filePath: string;
  /** Filename for display */
  fileName: string;
  /** Type of context file */
  fileType: "agents-md" | "claude-md" | "cursorrules" | "rules" | "other";
  /** Token count of the file content */
  tokenCount: number;
  /** File size in bytes */
  fileSize: number;
  /** Number of lines */
  lineCount: number;
}

/** Known context file patterns */
const CONTEXT_FILE_PATTERNS = [
  { pattern: /^agents\.md$/i, type: "agents-md" as const },
  { pattern: /^claude\.md$/i, type: "claude-md" as const },
  { pattern: /^\.cursorrules$/i, type: "cursorrules" as const },
  { pattern: /^\.rules$/i, type: "rules" as const },
  { pattern: /^copilot-instructions\.md$/i, type: "other" as const },
  { pattern: /^\.github\/copilot-instructions\.md$/i, type: "other" as const },
  { pattern: /^\.windsurfrules$/i, type: "other" as const },
];

/**
 * Check if a filename is a known context file.
 */
export function isContextFile(fileName: string): boolean {
  const base = basename(fileName);
  return CONTEXT_FILE_PATTERNS.some((p) => p.pattern.test(base));
}

/**
 * Detect the type of context file from its name.
 */
export function detectContextFileType(fileName: string): ContextFileResult["fileType"] {
  const base = basename(fileName);
  for (const { pattern, type } of CONTEXT_FILE_PATTERNS) {
    if (pattern.test(base)) return type;
  }
  return "other";
}

/**
 * Parse a context file and calculate its token cost.
 */
export async function parseContextFile(filePath: string): Promise<ContextFileResult> {
  const content = await readFile(filePath, "utf-8");
  const fileInfo = await stat(filePath);
  const fileName = basename(filePath);

  return {
    filePath,
    fileName,
    fileType: detectContextFileType(fileName),
    tokenCount: countTokens(content),
    fileSize: fileInfo.size,
    lineCount: content.split("\n").length,
  };
}
