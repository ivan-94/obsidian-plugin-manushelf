import { describe, expect, it } from "vitest";

import {
  discoverLibrary,
  type CatalogSource,
  type SourceEntry,
} from "../../src/catalog/discovery";

class MemoryCatalogSource implements CatalogSource {
  constructor(
    private readonly directories: Record<string, SourceEntry[]>,
    private readonly contents: Record<string, string>,
  ) {}

  async listFolder(path: string): Promise<SourceEntry[]> {
    return this.directories[path] ?? [];
  }

  async readText(path: string): Promise<string> {
    const value = this.contents[path];
    if (value === undefined) throw new Error(`Missing fixture: ${path}`);
    return value;
  }

  getFrontmatter(): Record<string, unknown> | undefined {
    return undefined;
  }

  fileExists(path: string): boolean {
    return path in this.contents;
  }

  getResourceUrl(path: string): string | undefined {
    return this.fileExists(path) ? `app://fixture/${path}` : undefined;
  }
}

describe("discoverLibrary", () => {
  it("uses a book manifest when present and a virtual manifest only when absent", async () => {
    const source = new MemoryCatalogSource(
      {
        books: [
          { type: "folder", path: "books/managed", name: "managed" },
          { type: "folder", path: "books/legacy", name: "legacy" },
        ],
        "books/managed": [
          { type: "file", path: "books/managed/manifest.json", name: "manifest.json", basename: "manifest", extension: "json" },
          { type: "file", path: "books/managed/index.md", name: "index.md", basename: "index", extension: "md" },
          { type: "file", path: "books/managed/first.md", name: "first.md", basename: "first", extension: "md" },
        ],
        "books/legacy": [
          { type: "file", path: "books/legacy/index.md", name: "index.md", basename: "index", extension: "md" },
          { type: "file", path: "books/legacy/00-start.md", name: "00-start.md", basename: "00-start", extension: "md" },
        ],
      },
      {
        "books/managed/manifest.json": JSON.stringify({
          schemaVersion: 1,
          id: "managed",
          title: "Manifest title",
          description: "Managed book",
          entry: "first.md",
          chapters: [{ type: "chapter", id: "first", title: "First", path: "first.md" }],
        }),
        "books/managed/index.md": "# Ignored index title",
        "books/managed/first.md": "# First",
        "books/legacy/index.md": "# Legacy title\n\nLegacy description.",
        "books/legacy/00-start.md": "# Start",
      },
    );

    const snapshot = await discoverLibrary(source, "books", true);

    expect(snapshot.books.map((book) => [book.title, book.source])).toEqual([
      ["Legacy title", "virtual"],
      ["Manifest title", "manifest"],
    ]);
  });
});
