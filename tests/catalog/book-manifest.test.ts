import { describe, expect, it } from "vitest";

import { parseBookManifest } from "../../src/catalog/book-manifest";

describe("parseBookManifest", () => {
  it("accepts a valid book manifest and preserves human chapter labels", () => {
    const result = parseBookManifest(
      JSON.stringify({
        schemaVersion: 1,
        id: "backend-kubernetes-ack",
        title: "后端开发者的 Kubernetes 与 ACK 实战小册",
        description: "沿着运行时生命线理解 Kubernetes。",
        entry: "00-前言.md",
        chapters: [
          {
            type: "chapter",
            id: "job",
            label: "05A",
            title: "Job：一次性任务",
            path: "05A-Job.md",
          },
        ],
      }),
      "outputs/books/k8s",
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.chapters[0]).toMatchObject({ label: "05A" });
    expect(result.value.entry).toBe("00-前言.md");
  });

  it("rejects entry paths that escape the book directory", () => {
    const result = parseBookManifest(
      JSON.stringify({
        schemaVersion: 1,
        id: "unsafe-book",
        title: "Unsafe book",
        description: "A manifest with an escaping entry path.",
        entry: "../outside.md",
        chapters: [
          {
            type: "chapter",
            id: "first",
            title: "First",
            path: "first.md",
          },
        ],
      }),
      "outputs/books/unsafe-book",
    );

    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: "PATH_ESCAPES_BOOK_ROOT", jsonPointer: "/entry" }),
    );
  });

  it("rejects duplicate chapter ids across nested parts", () => {
    const result = parseBookManifest(
      JSON.stringify({
        schemaVersion: 1,
        id: "duplicate-nodes",
        title: "Duplicate nodes",
        description: "A manifest with duplicate node ids.",
        entry: "first.md",
        chapters: [
          { type: "chapter", id: "same", title: "First", path: "first.md" },
          {
            type: "part",
            id: "part-one",
            title: "Part one",
            children: [
              { type: "chapter", id: "same", title: "Second", path: "second.md" },
            ],
          },
        ],
      }),
      "outputs/books/duplicate-nodes",
    );

    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: "NODE_ID_DUPLICATE", jsonPointer: "/chapters/1/children/0/id" }),
    );
  });
});
