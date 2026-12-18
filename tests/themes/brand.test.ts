import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/tokens.css", "utf8");

function luminance(token: string) {
  const hex = css.match(new RegExp("--color-" + token + ":\\s*#([a-f0-9]{6});", "i"))?.[1];
  if (!hex) throw new Error("Missing brand colour " + token);
  const channel = (offset: number) => {
    const value = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(2) + 0.0722 * channel(4);
}

describe("brand text contrast", () => {
  it.each([
    ["ink", "canvas"],
    ["muted", "canvas"],
    ["muted", "brand-soft"],
    ["on-brand", "brand"],
    ["accent-strong", "surface"],
    ["accent-strong", "brand-soft"],
    ["accent-light", "brand-strong"],
  ])("maintains normal text contrast for %s on %s", (first, second) => {
    const a = luminance(first),
      b = luminance(second);
    expect((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
