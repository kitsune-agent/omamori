# お守り omamori

**Context budget analyzer for AI agent tool configurations.**

Your MCP servers are eating your context window alive — and you can't even see it happening.

```
omamori scan ~/.config/claude/claude_desktop_config.json
```

```
  お守り omamori — Context Budget Report
  ──────────────────────────────────────────────────

  Context Window:  200,000 tokens (Claude 4 Sonnet)

  Tool Definitions
  ────────────────
  GitHub                  55,200 tokens  ██████░░░░░░░░░░░░░░  27.6% ~
  Filesystem               3,800 tokens  ░░░░░░░░░░░░░░░░░░░░   1.9% ~
  PostgreSQL               3,200 tokens  ░░░░░░░░░░░░░░░░░░░░   1.6% ~

  Summary
  ───────
  Total overhead:     62,200 tokens  (31.1%)
  Available for work: 137,800 tokens (68.9%)

  ✖  GitHub uses 27.6% of your context alone
     → Consider: gh CLI (uses 0 tokens — the model knows it natively)

  Grade: C (69% available)
  ──────────────────────────────────────────────────
```

## The Problem

MCP servers inject tool definitions into your agent's context window before any work begins. Nobody measures this. Here's what it actually costs:

| MCP Server | Tools | Token Cost | % of 200K Window |
|---|---|---|---|
| GitHub | 93 | ~55,000 | 27.6% |
| Microsoft Graph | 70 | ~28,000 | 14.0% |
| Linear | 25 | ~10,000 | 5.0% |
| Kubernetes | 20 | ~8,000 | 4.0% |
| Notion | 20 | ~8,000 | 4.0% |
| Slack | 18 | ~7,200 | 3.6% |
| Playwright | 15 | ~6,000 | 3.0% |
| Docker | 14 | ~5,600 | 2.8% |

A typical enterprise setup with 4-5 MCP servers: **150,000+ tokens of tool definitions**. That's 75% of a 200K context window gone before the agent thinks a single thought.

On a 128K model like GPT-4o, it's even worse.

omamori makes this visible. No AI required — pure static analysis, deterministic, instant.

## Install

```bash
# Run directly with npx
npx omamori scan ~/.config/claude/claude_desktop_config.json

# Or with bun
bunx omamori scan ~/.config/claude/claude_desktop_config.json

# Install globally
npm install -g omamori
```

## Usage

### Scan MCP Configurations

```bash
# Claude Desktop
omamori scan ~/.config/claude/claude_desktop_config.json

# Cursor
omamori scan .cursor/mcp.json

# VS Code
omamori scan .vscode/settings.json

# Any MCP config
omamori scan path/to/config.json
```

### Scan Context Files

AGENTS.md, CLAUDE.md, and .cursorrules also consume context tokens.

```bash
omamori scan CLAUDE.md
omamori scan AGENTS.md .cursorrules
```

### Scan Tool Schema Files

Point it at raw tool definition JSON files or a directory of them.

```bash
omamori scan tool-definitions.json
omamori scan ./tools/
```

### Scan Everything

Scan a project directory for all MCP configs, context files, and tool definitions.

```bash
omamori scan --all .
```

### Compare Configurations

See exactly what changed between two configs.

```bash
omamori compare before.json after.json
```

```
  お守り omamori — Config Comparison
  ──────────────────────────────────────────────────

  + Added
    + GitHub  55,200 tokens
    + Microsoft Graph  28,000 tokens

  - Removed
    - Memory  2,000 tokens

  Net change: +81,200 tokens
  Grade: A+ → D
  ──────────────────────────────────────────────────
```

### Choose a Model

Different models have different context windows. Specify which one you're targeting.

```bash
omamori scan config.json --model gpt-4o        # 128K context
omamori scan config.json --model gemini-2.5-pro # 1M context
omamori scan config.json --model deepseek-v3    # 128K context
```

List all known models:

```bash
omamori models
```

### JSON Output

Machine-readable output for piping into other tools.

```bash
omamori scan config.json --json
omamori scan config.json --json | jq '.summary.grade'
```

### CI Mode

Fail your pipeline if context overhead gets too high.

```bash
omamori scan --ci --min-available 60 .
# Exit code 0 if ≥60% available, exit code 1 if below
```

### Watch Mode

Monitor config files and re-scan on changes.

```bash
omamori scan config.json --watch
```

## Grading System

| Grade | Available Context | Meaning |
|---|---|---|
| **A+** | 90–100% | Minimal overhead. Great setup. |
| **A** | 80–89% | Lean tooling. Well optimized. |
| **B** | 70–79% | Reasonable. Some room to optimize. |
| **C** | 50–69% | Heavy tooling. Consider consolidation. |
| **D** | 30–49% | Context-starved. Agent will struggle with complex tasks. |
| **F** | <30% | Critical. More context on tools than on work. |

## Recommendations

omamori suggests lighter alternatives for heavy MCP servers:

| Heavy Server | Lighter Alternative | Why |
|---|---|---|
| GitHub MCP (55K tokens) | `gh` CLI | Model knows it natively — 0 tokens |
| PostgreSQL MCP | `psql` CLI | Model knows it natively — 0 tokens |
| Filesystem MCP | Shell commands (`ls`, `cat`) | Model knows them natively — 0 tokens |
| Microsoft Graph MCP (28K tokens) | `curl` + REST API | 70 tools is extreme |
| Docker MCP | `docker` CLI | Model knows it natively — 0 tokens |
| Kubernetes MCP | `kubectl` CLI | Model knows it natively — 0 tokens |

The pattern: if a model already knows the CLI tool, the MCP server is pure overhead.

## How Token Counting Works

omamori uses a fast word-based approximation: `words × 1.3` plus adjustments for JSON punctuation. This correlates well with BPE tokenizers used by Claude and GPT models.

Exact token counts don't matter here — **relative sizes and percentages do**. Whether GitHub MCP is 54,800 or 55,600 tokens is irrelevant. What matters is that it's eating 27% of your context.

For known MCP servers, omamori uses a built-in database of measured tool counts and token costs. For unknown servers, it estimates based on config complexity.

## Philosophy

- **No AI required** — Pure static analysis. No LLM calls, no API keys.
- **Deterministic** — Same input, same output, every time.
- **Instant** — Scanning completes in milliseconds.
- **Zero (runtime) dependencies** — Just TypeScript and Bun.
- **Beautiful output** — Because developer tools should be a joy to use.

## Development

```bash
# Clone and install
git clone https://github.com/kitsune-agent/omamori
cd omamori
bun install

# Run tests
bun test

# Run the CLI
bun run src/index.ts scan <path>

# Build
bun run build
```

## License

MIT
