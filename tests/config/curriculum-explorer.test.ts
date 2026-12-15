import { describe, expect, test } from "vitest";
import {
  chaptersForSubject,
  collectPages,
  parseBulkLines,
  parseCsv,
  parseCurriculumCsv,
  pathKeysFor,
  planSwap,
  slugifyTitle,
  unassignedChapters,
  uniqueSlug,
} from "@/components/admin/curriculum-explorer-utils";
import { visibleAdminNavItems } from "@/config/admin-navigation";

describe("Phase 5J.4 admin navigation", () => {
  test("sidebar regroups to Workspace/Management/Tools unified homes (legacy routes preserved)", () => {
    const hrefs = visibleAdminNavItems(["content.read", "admin.overview", "users.read", "admin.access", "audit.read", "admin.bootstrap"]).map((i) => i.href);
    expect(hrefs).toContain("/admin/curriculum-explorer");
    expect(hrefs).toContain("/admin/content-studio");
    expect(hrefs).toContain("/admin/question-bank");
    expect(hrefs).toContain("/admin/review-publish");
    expect(hrefs).toContain("/admin/users-access");
    expect(hrefs).toContain("/admin/settings");
    for (const legacy of [
      "/admin/boards",
      "/admin/classes",
      "/admin/streams",
      "/admin/subjects",
      "/admin/curriculum",
      "/admin/chapters",
      "/admin/topics",
      "/admin/videos",
      "/admin/notes",
      "/admin/questions",
      "/admin/question-sets",
      "/admin/review",
      "/admin/publishing",
      "/admin/users",
    ]) {
      expect(hrefs).not.toContain(legacy);
    }
  });

  test("explorer/content are hidden without content.read; settings needs admin.access", () => {
    const hrefs = visibleAdminNavItems([]).map((i) => i.href);
    expect(hrefs).not.toContain("/admin/curriculum-explorer");
    expect(hrefs).not.toContain("/admin/content-studio");
    expect(hrefs).not.toContain("/admin/settings");
  });
});

describe("explorer pure helpers", () => {
  test("slugifyTitle produces backend-valid slugs", () => {
    expect(slugifyTitle("Rational Numbers")).toBe("rational-numbers");
    expect(slugifyTitle("  Properties — Part 1! ")).toBe("properties-part-1");
    expect(slugifyTitle("")).toBe("item");
    expect(slugifyTitle("गणित")).toBe("item");
    expect(uniqueSlug("intro", new Set(["intro"]))).toBe("intro-2");
  });

  test("parseBulkLines flags empty, in-batch and existing duplicates, splits EN|HI", () => {
    const lines = parseBulkLines(
      "Alpha\nAlpha\nBeta | बीटा\nExisting One\n\n",
      ["existing one"],
    );
    expect(lines[0]).toMatchObject({ titleEn: "Alpha", error: null });
    expect(lines[1]).toMatchObject({ error: "duplicate-in-batch" });
    expect(lines[2]).toMatchObject({ titleEn: "Beta", titleHi: "बीटा", error: null });
    expect(lines[3]).toMatchObject({ error: "duplicate-existing" });
    expect(lines[4]).toMatchObject({ error: "empty" });
  });

  test("parseCsv handles quoted fields and CRLF", () => {
    const rows = parseCsv('a,"b,c","d""e"\r\n1,2,3\n');
    expect(rows).toEqual([
      ["a", "b,c", 'd"e'],
      ["1", "2", "3"],
    ]);
  });

  test("parseCurriculumCsv maps spec columns and infers numbering", () => {
    const csv = [
      "Chapter number,Chapter title,Topic number,Topic title,Description",
      "1,Rational Numbers,1,Introduction,",
      "1,Rational Numbers,2,Properties,",
      ",Linear Equations,,Solving,",
    ].join("\n");
    const { rows, error } = parseCurriculumCsv(csv);
    expect(error).toBeNull();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ chapterNumber: 1, topicNumber: 1, topicTitleEn: "Introduction" });
    expect(rows[2]).toMatchObject({ chapterNumber: 2, topicNumber: 1, topicTitleEn: "Solving" });
  });

  test("parseCurriculumCsv reports missing chapter column and bad numbers", () => {
    expect(parseCurriculumCsv("foo,bar\n1,2").error).toBe("missing-chapter-title-column");
    const { rows } = parseCurriculumCsv("chapterNumber,chapterTitleEn\nx,Title");
    expect(rows[0]!.error).toBe("invalid-chapter-number");
  });

  test("chaptersForSubject pins by subject; legacy nulls only for single-subject curricula", () => {
    const curriculum = { subjectIds: ["math", "science"] };
    const chapters = [
      { id: "c1", subjectId: "math" },
      { id: "c2", subjectId: "science" },
      { id: "c3", subjectId: null },
    ];
    expect(chaptersForSubject(chapters, curriculum, "math").map((c) => c.id)).toEqual(["c1"]);
    expect(unassignedChapters(chapters, curriculum).map((c) => c.id)).toEqual(["c3"]);
    const single = { subjectIds: ["math"] };
    expect(chaptersForSubject(chapters, single, "math").map((c) => c.id)).toEqual(["c1", "c3"]);
    expect(unassignedChapters(chapters, single)).toEqual([]);
  });

  test("pathKeysFor derives expandable ancestors per node kind", () => {
    expect(pathKeysFor("board:cbse")).toEqual(["board:cbse"]);
    expect(pathKeysFor("class:cbse:11")).toEqual(["board:cbse", "class:cbse:11"]);
    expect(pathKeysFor("stream:cbse:11:science")).toEqual([
      "board:cbse",
      "class:cbse:11",
      "stream:cbse:11:science",
    ]);
    expect(pathKeysFor("subject:curr_x:math")).toEqual(["subject:curr_x:math"]);
    expect(pathKeysFor("topic:t1")).toEqual(["chapter:t1", "topic:t1"]);
  });

  test("collectPages drains cursor pages and stops on null/repeated cursors", async () => {
    const pages: Record<string, { items: number[]; nextCursor: string | null }> = {
      "": { items: [1, 2], nextCursor: "2" },
      "2": { items: [3], nextCursor: "3" },
      "3": { items: [4], nextCursor: null },
    };
    await expect(collectPages((cursor) => Promise.resolve(pages[cursor ?? ""]!))).resolves.toEqual([1, 2, 3, 4]);
    // repeated cursor must not loop forever
    await expect(
      collectPages(() => Promise.resolve({ items: [1], nextCursor: "loop" })),
    ).resolves.toEqual([1, 1]);
  });

  test("planSwap exchanges neighbour numbers and refuses edges", () => {
    const items = [
      { id: "a", number: 1 },
      { id: "b", number: 2 },
      { id: "c", number: 3 },
    ];
    expect(planSwap(items, 1, "up")).toEqual({
      updates: [
        { id: "b", value: 1 },
        { id: "a", value: 2 },
      ],
      swappedIndex: 0,
    });
    expect(planSwap(items, 0, "up")).toBeNull();
    expect(planSwap(items, 2, "down")).toBeNull();
  });
});
