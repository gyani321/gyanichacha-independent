import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";

type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

/**
 * Produces a comparable signature of every JSON path and its type/length.
 * Comparing signatures catches missing keys, extra keys, changed array lengths
 * and changed value types between locales.
 */
function collectShape(value: JsonValue, prefix: string, out: string[]): void {
  if (Array.isArray(value)) {
    out.push(`${prefix}#array:${value.length}`);
    value.forEach((item, index) => collectShape(item, `${prefix}[${index}]`, out));
    return;
  }

  if (value !== null && typeof value === "object") {
    for (const [key, child] of Object.entries(value)) {
      collectShape(child, prefix ? `${prefix}.${key}` : key, out);
    }
    return;
  }

  out.push(`${prefix}:${value === null ? "null" : typeof value}`);
}

function shapeOf(value: JsonValue): string[] {
  const signature: string[] = [];
  collectShape(value, "", signature);
  return signature;
}

function collectStrings(value: JsonValue, out: string[]): void {
  if (typeof value === "string") {
    out.push(value);
    return;
  }

  if (Array.isArray(value)) {
    value.forEach((item) => collectStrings(item, out));
    return;
  }

  if (value !== null && typeof value === "object") {
    Object.values(value).forEach((child) => collectStrings(child, out));
  }
}

function stringsOf(value: JsonValue): string[] {
  const strings: string[] = [];
  collectStrings(value, strings);
  return strings;
}

describe("localized messages", () => {
  it("has an identical key, array-length and type shape in English and Hindi", () => {
    expect(shapeOf(hi as JsonValue)).toEqual(shapeOf(en as JsonValue));
  });

  it("contains no empty user-facing strings in either locale", () => {
    expect(stringsOf(en as JsonValue).filter((value) => value.trim() === "")).toHaveLength(0);
    expect(stringsOf(hi as JsonValue).filter((value) => value.trim() === "")).toHaveLength(0);
  });

  it("keeps localized text intact across platform encodings", () => {
    for (const messages of [en, hi]) {
      expect(stringsOf(messages).filter((value) => /\?\?|�|1\?12/.test(value))).toEqual([]);
    }
  });

  it("covers every landing, preview and dashboard section used by the UI", () => {
    const requiredKeys = [
      "meta.title",
      "common.skipToContent",
      "nav.startLearning",
      "footer.legalNote",
      "home.hero.title",
      "home.hero.notice",
      "home.strip.items",
      "home.curriculum.items",
      "home.curriculum.action",
      "home.features.items",
      "home.workspace.demo",
      "home.faq.items",
      "themes.little-explorers.name",
      "themes.future-achievers.description",
      "preview.dashboards.little.activities",
      "preview.dashboards.young.journey",
      "preview.dashboards.champions.leaderboardNote",
      "preview.dashboards.achievers.timetable",
    ];

    for (const key of requiredKeys) {
      const segments = key.split(".");
      const resolve = (source: JsonValue): JsonValue | undefined =>
        segments.reduce<JsonValue | undefined>((current, segment) => {
          if (current === null || typeof current !== "object" || Array.isArray(current)) {
            return undefined;
          }

          return current[segment];
        }, source);

      expect(resolve(en as JsonValue), `English key ${key}`).toBeDefined();
      expect(resolve(hi as JsonValue), `Hindi key ${key}`).toBeDefined();
    }
  });

  it("actually translates key visible copy instead of leaving English in Hindi", () => {
    const pairs: ReadonlyArray<readonly [string, string, string]> = [
      ["meta description", en.meta.description, hi.meta.description],
      ["hero title", en.home.hero.title, hi.home.hero.title],
      ["FAQ answer", en.home.faq.items[0].answer, hi.home.faq.items[0].answer],
      ["theme name", en.themes["little-explorers"].name, hi.themes["little-explorers"].name],
      [
        "achiever timetable note",
        en.preview.dashboards.achievers.timetableNote,
        hi.preview.dashboards.achievers.timetableNote,
      ],
    ];

    for (const [label, english, hindi] of pairs) {
      expect(hindi, `${label} should be different from English`).not.toBe(english);
    }
  });
});
