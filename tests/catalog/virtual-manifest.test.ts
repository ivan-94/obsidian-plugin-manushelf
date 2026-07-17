import { describe, expect, it } from "vitest";

import { createVirtualManifest } from "../../src/catalog/virtual-manifest";

describe("createVirtualManifest", () => {
  it("derives a stable reading order from root chapters and ignores nested drafts", () => {
    const result = createVirtualManifest({
      folderPath: "outputs/books/示例书",
      folderName: "示例书",
      index: {
        path: "outputs/books/示例书/index.md",
        basename: "index",
        content: "# 示例书正式标题\n\n这是一本用于验证兼容模式的书。\n",
      },
      markdownFiles: [
        {
          path: "outputs/books/示例书/05A-Job.md",
          basename: "05A-Job",
          content: "# Job：一次性任务\n",
        },
        {
          path: "outputs/books/示例书/00-前言.md",
          basename: "00-前言",
          content: "# 前言\n",
        },
        {
          path: "outputs/books/示例书/plan.md",
          basename: "plan",
          content: "# 写作计划\n",
        },
        {
          path: "outputs/books/示例书/reader/00-reader.md",
          basename: "00-reader",
          content: "# Reader draft\n",
        },
      ],
    });

    expect(result.value.title).toBe("示例书正式标题");
    expect(result.value.description).toBe("这是一本用于验证兼容模式的书。");
    expect(result.value.entry).toBe("index.md");
    expect(result.value.chapters.map((chapter) => chapter.type === "chapter" && chapter.label)).toEqual([
      "00",
      "05A",
    ]);
  });
});
