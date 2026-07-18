import { describe, expect, it } from "vitest";

import { parseBookManifest, type BookManifest } from "../../src/catalog/book-manifest";

describe("parseBookManifest", () => {
  it("accepts an entry-only manifest and defaults the entry to index.md", () => {
    const result = parseBookManifest(
      JSON.stringify({ schemaVersion: 1 }),
      "outputs/books/minimal",
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.entry).toBe("index.md");
  });

  it("keeps forward-compatible fields that the current UI does not understand", () => {
    const result = parseBookManifest(
      JSON.stringify({ schemaVersion: 1, future: { keep: true } }),
      "outputs/books/future",
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect((result.value as BookManifest & { future: unknown }).future).toEqual({ keep: true });
  });

  it("accepts valid legacy chapter metadata without using it for navigation", () => {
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
    expect(result.value.chapters).toEqual([]);
    expect(result.value.entry).toBe("00-前言.md");
  });

  it("ignores malformed legacy chapter metadata because chapters are no longer configured", () => {
    const result = parseBookManifest(
      JSON.stringify({
        schemaVersion: 1,
        entry: "index.md",
        chapters: [{ oldShape: true }, "historic-value"],
      }),
      "outputs/books/legacy",
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.entry).toBe("index.md");
    expect(result.value.chapters).toEqual([]);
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

});
