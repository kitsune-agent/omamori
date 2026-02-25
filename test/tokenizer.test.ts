import { describe, it, expect } from "vitest";
import { countTokens, countTokensInJSON } from "../src/tokenizer.ts";

describe("countTokens", () => {
  it("returns 0 for empty string", () => {
    expect(countTokens("")).toBe(0);
  });

  it("returns 0 for whitespace-only string", () => {
    expect(countTokens("   \n\t  ")).toBe(0);
  });

  it("counts tokens for simple text", () => {
    const tokens = countTokens("Hello world");
    expect(tokens).toBeGreaterThan(0);
    expect(tokens).toBeLessThan(10);
  });

  it("counts tokens for longer text", () => {
    const text = "This is a longer piece of text that should have more tokens than a short one";
    const tokens = countTokens(text);
    // ~15 words * 1.3 ≈ ~20 tokens
    expect(tokens).toBeGreaterThan(10);
    expect(tokens).toBeLessThan(30);
  });

  it("counts additional tokens for JSON-like punctuation", () => {
    const plain = "name description type string";
    const json = '{"name": "description", "type": "string"}';

    const plainTokens = countTokens(plain);
    const jsonTokens = countTokens(json);

    // JSON should have more tokens due to punctuation
    expect(jsonTokens).toBeGreaterThan(plainTokens);
  });

  it("handles multiline text", () => {
    const text = `Line one
Line two
Line three`;
    const tokens = countTokens(text);
    expect(tokens).toBeGreaterThan(0);
  });

  it("scales roughly linearly with text length", () => {
    const short = "hello world";
    const long = Array(10).fill("hello world").join(" ");

    const shortTokens = countTokens(short);
    const longTokens = countTokens(long);

    // Long text should be roughly 10x the short text
    expect(longTokens / shortTokens).toBeGreaterThan(5);
    expect(longTokens / shortTokens).toBeLessThan(15);
  });
});

describe("countTokensInJSON", () => {
  it("counts tokens for a simple object", () => {
    const obj = { name: "test", value: 42 };
    const tokens = countTokensInJSON(obj);
    expect(tokens).toBeGreaterThan(0);
  });

  it("counts tokens for an array of objects", () => {
    const arr = [
      { name: "tool1", description: "A tool" },
      { name: "tool2", description: "Another tool" },
    ];
    const tokens = countTokensInJSON(arr);
    expect(tokens).toBeGreaterThan(10);
  });

  it("returns more tokens for larger objects", () => {
    const small = { name: "test" };
    const large = {
      name: "test",
      description: "A longer description of what this does",
      inputSchema: {
        type: "object",
        properties: {
          path: { type: "string", description: "The path" },
          content: { type: "string", description: "The content" },
        },
        required: ["path", "content"],
      },
    };

    expect(countTokensInJSON(large)).toBeGreaterThan(countTokensInJSON(small));
  });
});
