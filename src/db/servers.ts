/**
 * Known MCP server database with approximate tool counts and token costs.
 * Data sourced from real-world measurements and MCP server documentation.
 *
 * Token costs represent the approximate number of tokens consumed by the
 * server's tool definitions when injected into an agent's context.
 */

export interface KnownServer {
  /** Human-readable name */
  name: string;
  /** Number of tools exposed */
  toolCount: number;
  /** Approximate token cost of all tool definitions */
  tokenCost: number;
  /** npm package or identifier */
  packageNames: string[];
  /** Category for grouping */
  category: "code" | "data" | "search" | "filesystem" | "browser" | "productivity" | "other";
}

export const KNOWN_SERVERS: Record<string, KnownServer> = {
  "github": {
    name: "GitHub",
    toolCount: 93,
    tokenCost: 55_200,
    packageNames: [
      "@modelcontextprotocol/server-github",
      "@anthropic/mcp-server-github",
      "github-mcp-server",
    ],
    category: "code",
  },
  "filesystem": {
    name: "Filesystem",
    toolCount: 11,
    tokenCost: 3_800,
    packageNames: [
      "@modelcontextprotocol/server-filesystem",
      "mcp-server-filesystem",
    ],
    category: "filesystem",
  },
  "postgres": {
    name: "PostgreSQL",
    toolCount: 8,
    tokenCost: 3_200,
    packageNames: [
      "@modelcontextprotocol/server-postgres",
      "mcp-server-postgres",
    ],
    category: "data",
  },
  "sqlite": {
    name: "SQLite",
    toolCount: 6,
    tokenCost: 2_400,
    packageNames: [
      "@modelcontextprotocol/server-sqlite",
      "mcp-server-sqlite",
    ],
    category: "data",
  },
  "brave-search": {
    name: "Brave Search",
    toolCount: 2,
    tokenCost: 800,
    packageNames: [
      "@modelcontextprotocol/server-brave-search",
      "mcp-server-brave-search",
    ],
    category: "search",
  },
  "playwright": {
    name: "Playwright",
    toolCount: 15,
    tokenCost: 6_000,
    packageNames: [
      "@playwright/mcp",
      "@anthropic/mcp-server-playwright",
    ],
    category: "browser",
  },
  "puppeteer": {
    name: "Puppeteer",
    toolCount: 12,
    tokenCost: 4_800,
    packageNames: [
      "@modelcontextprotocol/server-puppeteer",
      "mcp-server-puppeteer",
    ],
    category: "browser",
  },
  "slack": {
    name: "Slack",
    toolCount: 18,
    tokenCost: 7_200,
    packageNames: [
      "@modelcontextprotocol/server-slack",
      "mcp-server-slack",
    ],
    category: "productivity",
  },
  "google-drive": {
    name: "Google Drive",
    toolCount: 10,
    tokenCost: 4_000,
    packageNames: [
      "@modelcontextprotocol/server-gdrive",
      "mcp-server-google-drive",
    ],
    category: "productivity",
  },
  "memory": {
    name: "Memory",
    toolCount: 5,
    tokenCost: 2_000,
    packageNames: [
      "@modelcontextprotocol/server-memory",
      "mcp-server-memory",
    ],
    category: "other",
  },
  "fetch": {
    name: "Fetch",
    toolCount: 2,
    tokenCost: 800,
    packageNames: [
      "@modelcontextprotocol/server-fetch",
      "mcp-server-fetch",
    ],
    category: "other",
  },
  "sequential-thinking": {
    name: "Sequential Thinking",
    toolCount: 1,
    tokenCost: 400,
    packageNames: [
      "@modelcontextprotocol/server-sequential-thinking",
    ],
    category: "other",
  },
  "everything": {
    name: "Everything",
    toolCount: 6,
    tokenCost: 2_400,
    packageNames: [
      "@modelcontextprotocol/server-everything",
    ],
    category: "other",
  },
  "linear": {
    name: "Linear",
    toolCount: 25,
    tokenCost: 10_000,
    packageNames: [
      "mcp-server-linear",
      "@linear/mcp-server",
    ],
    category: "productivity",
  },
  "notion": {
    name: "Notion",
    toolCount: 20,
    tokenCost: 8_000,
    packageNames: [
      "mcp-server-notion",
      "@notionhq/mcp-server",
    ],
    category: "productivity",
  },
  "sentry": {
    name: "Sentry",
    toolCount: 12,
    tokenCost: 4_800,
    packageNames: [
      "@sentry/mcp-server",
      "mcp-server-sentry",
    ],
    category: "code",
  },
  "graphql": {
    name: "GraphQL",
    toolCount: 4,
    tokenCost: 1_600,
    packageNames: [
      "mcp-server-graphql",
    ],
    category: "data",
  },
  "mysql": {
    name: "MySQL",
    toolCount: 8,
    tokenCost: 3_200,
    packageNames: [
      "mcp-server-mysql",
    ],
    category: "data",
  },
  "redis": {
    name: "Redis",
    toolCount: 10,
    tokenCost: 4_000,
    packageNames: [
      "mcp-server-redis",
    ],
    category: "data",
  },
  "docker": {
    name: "Docker",
    toolCount: 14,
    tokenCost: 5_600,
    packageNames: [
      "mcp-server-docker",
    ],
    category: "code",
  },
  "kubernetes": {
    name: "Kubernetes",
    toolCount: 20,
    tokenCost: 8_000,
    packageNames: [
      "mcp-server-kubernetes",
      "mcp-server-k8s",
    ],
    category: "code",
  },
  "microsoft-graph": {
    name: "Microsoft Graph",
    toolCount: 70,
    tokenCost: 28_000,
    packageNames: [
      "mcp-server-microsoft-graph",
      "@microsoft/mcp-server-graph",
    ],
    category: "productivity",
  },
};

/**
 * Try to identify a known server from its command/args configuration.
 * Returns the server key if found, undefined otherwise.
 */
export function identifyServer(command: string, args?: string[]): string | undefined {
  const allText = [command, ...(args ?? [])].join(" ").toLowerCase();

  for (const [key, server] of Object.entries(KNOWN_SERVERS)) {
    for (const pkg of server.packageNames) {
      if (allText.includes(pkg.toLowerCase())) {
        return key;
      }
    }
  }

  // Fallback: try matching by key name in the command
  for (const key of Object.keys(KNOWN_SERVERS)) {
    if (allText.includes(key)) {
      return key;
    }
  }

  return undefined;
}

/**
 * Get a known server's info by key.
 */
export function getKnownServer(key: string): KnownServer | undefined {
  return KNOWN_SERVERS[key];
}
