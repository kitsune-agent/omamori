#!/usr/bin/env node

/**
 * omamori — Context budget analyzer for AI agent tool configurations.
 *
 * Scans MCP configs, tool definitions, and context files to show
 * how much of your context window is consumed before work begins.
 */

import { scan, type ScanOptions } from "./scanner.ts";
import { formatReport, formatReportJSON } from "./reporter.ts";
import { compareBudgets, formatComparison, formatComparisonJSON } from "./compare.ts";
import { MODELS, DEFAULT_MODEL } from "./db/models.ts";
import { watch } from "fs";

const VERSION = "0.1.0";

interface CLIOptions {
  command: "scan" | "compare" | "models" | "help" | "version";
  paths: string[];
  modelId: string;
  json: boolean;
  ci: boolean;
  minAvailable: number;
  scanAll: boolean;
  watch: boolean;
}

function parseArgs(args: string[]): CLIOptions {
  const options: CLIOptions = {
    command: "scan",
    paths: [],
    modelId: DEFAULT_MODEL,
    json: false,
    ci: false,
    minAvailable: 50,
    scanAll: false,
    watch: false,
  };

  let i = 0;
  while (i < args.length) {
    const arg = args[i]!;

    switch (arg) {
      case "scan":
        options.command = "scan";
        break;
      case "compare":
        options.command = "compare";
        break;
      case "models":
        options.command = "models";
        break;
      case "help":
      case "--help":
      case "-h":
        options.command = "help";
        break;
      case "version":
      case "--version":
      case "-v":
        options.command = "version";
        break;
      case "--model":
      case "-m":
        i++;
        options.modelId = args[i] ?? DEFAULT_MODEL;
        break;
      case "--json":
        options.json = true;
        break;
      case "--ci":
        options.ci = true;
        break;
      case "--min-available":
        i++;
        options.minAvailable = parseInt(args[i] ?? "50", 10);
        break;
      case "--all":
        options.scanAll = true;
        break;
      case "--watch":
      case "-w":
        options.watch = true;
        break;
      default:
        if (!arg.startsWith("-")) {
          options.paths.push(arg);
        }
        break;
    }
    i++;
  }

  // If first positional arg could be a command but wasn't matched, it's a path
  // (already handled by default case)

  return options;
}

function printHelp(): void {
  console.log(`
  \x1b[1m\x1b[35mお守り\x1b[0m \x1b[1momamori\x1b[0m v${VERSION}
  Context budget analyzer for AI agent tool configurations.

  \x1b[1mUSAGE\x1b[0m
    omamori scan <paths...>              Scan files/directories for context overhead
    omamori compare <before> <after>     Compare two configurations
    omamori models                       List known model context windows
    omamori help                         Show this help message
    omamori version                      Show version

  \x1b[1mSCAN OPTIONS\x1b[0m
    --model, -m <id>     Model for context window size (default: ${DEFAULT_MODEL})
    --json               Output as JSON
    --all                Scan all known file types in directories
    --ci                 CI mode: exit non-zero if below threshold
    --min-available <n>  Minimum available % for CI mode (default: 50)
    --watch, -w          Watch for config file changes

  \x1b[1mEXAMPLES\x1b[0m
    omamori scan ~/.config/claude/claude_desktop_config.json
    omamori scan .cursor/mcp.json --model gpt-4o
    omamori scan --all . --json
    omamori scan CLAUDE.md AGENTS.md
    omamori compare before.json after.json
    omamori scan --ci --min-available 60 .
`);
}

function printModels(): void {
  console.log(`\n  \x1b[1mKnown Models\x1b[0m\n`);
  for (const [id, model] of Object.entries(MODELS)) {
    console.log(`  ${id.padEnd(20)} ${model.contextWindow.toLocaleString("en-US").padStart(10)} tokens  (${model.provider})`);
  }
  console.log("");
}

async function runScan(options: CLIOptions): Promise<void> {
  if (options.paths.length === 0) {
    console.error("Error: No paths specified. Run 'omamori help' for usage.");
    process.exit(1);
  }

  const scanOptions: ScanOptions = {
    modelId: options.modelId,
    scanAll: options.scanAll,
  };

  const result = await scan(options.paths, scanOptions);

  if (options.json) {
    console.log(formatReportJSON(result.report, result.recommendations));
  } else {
    console.log(formatReport(result.report, result.recommendations));
  }

  // CI mode: exit non-zero if below threshold
  if (options.ci) {
    if (result.report.availablePercentage < options.minAvailable) {
      process.exit(1);
    }
  }
}

async function runCompare(options: CLIOptions): Promise<void> {
  if (options.paths.length < 2) {
    console.error("Error: Compare requires two paths. Run 'omamori help' for usage.");
    process.exit(1);
  }

  const [beforePath, afterPath] = options.paths;

  const scanOptions: ScanOptions = { modelId: options.modelId };
  const beforeResult = await scan([beforePath!], scanOptions);
  const afterResult = await scan([afterPath!], scanOptions);

  const comparison = compareBudgets(beforeResult.report, afterResult.report);

  if (options.json) {
    console.log(formatComparisonJSON(comparison));
  } else {
    console.log(formatComparison(comparison));
  }
}

function runWatch(options: CLIOptions): void {
  if (options.paths.length === 0) {
    console.error("Error: No paths specified for watch mode.");
    process.exit(1);
  }

  console.log(`\x1b[2mWatching for changes...\x1b[0m\n`);

  // Run initial scan
  runScan(options);

  // Watch each path
  for (const path of options.paths) {
    watch(path, { recursive: false }, async (_eventType, _filename) => {
      console.clear();
      console.log(`\x1b[2mChange detected, rescanning...\x1b[0m\n`);
      try {
        await runScan(options);
      } catch (err) {
        console.error(`Error rescanning: ${err}`);
      }
    });
  }
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  try {
    switch (options.command) {
      case "help":
        printHelp();
        break;
      case "version":
        console.log(VERSION);
        break;
      case "models":
        printModels();
        break;
      case "compare":
        await runCompare(options);
        break;
      case "scan":
        if (options.watch) {
          runWatch(options);
        } else {
          await runScan(options);
        }
        break;
    }
  } catch (err) {
    if (err instanceof Error) {
      console.error(`\x1b[31mError:\x1b[0m ${err.message}`);
    } else {
      console.error(`\x1b[31mError:\x1b[0m ${err}`);
    }
    process.exit(1);
  }
}

main();
