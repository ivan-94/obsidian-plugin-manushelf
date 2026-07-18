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
  it("uses the first naturally sorted Markdown file when a book has no index.md", async () => {
    const source = new MemoryCatalogSource(
      {
        books: [{ type: "folder", path: "books/smart", name: "smart" }],
        "books/smart": [
          { type: "file", path: "books/smart/10-later.md", name: "10-later.md", basename: "10-later", extension: "md" },
          { type: "file", path: "books/smart/2-start.md", name: "2-start.md", basename: "2-start", extension: "md" },
        ],
      },
      {
        "books/smart/10-later.md": "# Later",
        "books/smart/2-start.md": "# Smart start\n\nAutomatically discovered.",
      },
    );

    const snapshot = await discoverLibrary(source, "books", true);

    expect(snapshot.books).toHaveLength(1);
    expect(snapshot.books[0]).toMatchObject({
      title: "Smart start",
      description: "Automatically discovered.",
      entryPath: "books/smart/2-start.md",
      source: "virtual",
      navigable: true,
    });
  });

  it("does not mistake a library container for a book because nested folders contain Markdown", async () => {
    const source = new MemoryCatalogSource(
      {
        books: [{ type: "folder", path: "books/container", name: "container" }],
        "books/container": [{ type: "folder", path: "books/container/nested-book", name: "nested-book" }],
        "books/container/nested-book": [
          { type: "file", path: "books/container/nested-book/index.md", name: "index.md", basename: "index", extension: "md" },
        ],
      },
      { "books/container/nested-book/index.md": "# Nested book" },
    );

    const snapshot = await discoverLibrary(source, "books", true);

    expect(snapshot.books).toEqual([]);
  });

  it("prefers a root Markdown file before recursively discovered chapter files", async () => {
    const source = new MemoryCatalogSource(
      {
        books: [{ type: "folder", path: "books/root-first", name: "root-first" }],
        "books/root-first": [
          { type: "folder", path: "books/root-first/chapters", name: "chapters" },
          { type: "file", path: "books/root-first/zz-preface.md", name: "zz-preface.md", basename: "zz-preface", extension: "md" },
        ],
        "books/root-first/chapters": [
          { type: "file", path: "books/root-first/chapters/01-start.md", name: "01-start.md", basename: "01-start", extension: "md" },
        ],
      },
      {
        "books/root-first/zz-preface.md": "# Root preface",
        "books/root-first/chapters/01-start.md": "# Nested chapter",
      },
    );

    const snapshot = await discoverLibrary(source, "books", true);

    expect(snapshot.books[0]?.entryPath).toBe("books/root-first/zz-preface.md");
  });

  it("automatically discovers a case-insensitive cover image in the book directory", async () => {
    const source = new MemoryCatalogSource(
      {
        books: [{ type: "folder", path: "books/covered", name: "covered" }],
        "books/covered": [
          { type: "file", path: "books/covered/index.md", name: "index.md", basename: "index", extension: "md" },
          { type: "file", path: "books/covered/Cover.GIF", name: "Cover.GIF", basename: "Cover", extension: "GIF" },
        ],
      },
      {
        "books/covered/index.md": "# Covered",
        "books/covered/Cover.GIF": "image-bytes",
      },
    );

    const snapshot = await discoverLibrary(source, "books", true);

    expect(snapshot.books[0]?.coverUrl).toBe("app://fixture/books/covered/Cover.GIF");
  });

  it("keeps automatic entry discovery when a manifest customizes metadata but not entry", async () => {
    const source = new MemoryCatalogSource(
      {
        books: [{ type: "folder", path: "books/managed-smart", name: "managed-smart" }],
        "books/managed-smart": [
          { type: "file", path: "books/managed-smart/manifest.json", name: "manifest.json", basename: "manifest", extension: "json" },
          { type: "file", path: "books/managed-smart/01-opening.md", name: "01-opening.md", basename: "01-opening", extension: "md" },
        ],
      },
      {
        "books/managed-smart/manifest.json": JSON.stringify({ schemaVersion: 1, title: "Custom title" }),
        "books/managed-smart/01-opening.md": "# Discovered entry\n\nDerived description.",
      },
    );

    const snapshot = await discoverLibrary(source, "books", true);

    expect(snapshot.books[0]).toMatchObject({
      title: "Custom title",
      description: "Derived description.",
      entryPath: "books/managed-smart/01-opening.md",
      source: "manifest",
      navigable: true,
      metadata: {
        automatic: {
          title: "Discovered entry",
          description: "Derived description.",
          entry: "01-opening.md",
        },
        configured: { title: "Custom title" },
      },
    });
  });

  it("uses index.md as the default entry and derives display metadata without chapter configuration", async () => {
    const source = new MemoryCatalogSource(
      {
        books: [{ type: "folder", path: "books/minimal", name: "minimal" }],
        "books/minimal": [
          { type: "file", path: "books/minimal/manifest.json", name: "manifest.json", basename: "manifest", extension: "json" },
          { type: "file", path: "books/minimal/index.md", name: "index.md", basename: "index", extension: "md" },
        ],
      },
      {
        "books/minimal/manifest.json": JSON.stringify({ schemaVersion: 1 }),
        "books/minimal/index.md": "# Minimal book\n\nDerived description.",
      },
    );

    const snapshot = await discoverLibrary(source, "books", true);

    expect(snapshot.books).toHaveLength(1);
    expect(snapshot.books[0]).toMatchObject({
      title: "Minimal book",
      description: "Derived description.",
      entryPath: "books/minimal/index.md",
      chapterCount: 0,
      source: "manifest",
      navigable: true,
    });
  });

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

  it("blocks navigation for duplicate explicit book ids", async () => {
    const folders = ["first", "second"];
    const source = new MemoryCatalogSource(
      {
        books: folders.map((name) => ({ type: "folder" as const, path: `books/${name}`, name })),
        ...Object.fromEntries(folders.map((name) => [
          `books/${name}`,
          [
            { type: "file", path: `books/${name}/manifest.json`, name: "manifest.json", basename: "manifest", extension: "json" },
            { type: "file", path: `books/${name}/index.md`, name: "index.md", basename: "index", extension: "md" },
          ],
        ])),
      },
      Object.fromEntries(folders.flatMap((name) => [
        [`books/${name}/manifest.json`, JSON.stringify({ schemaVersion: 1, id: "duplicate" })],
        [`books/${name}/index.md`, `# ${name}`],
      ])),
    );

    const snapshot = await discoverLibrary(source, "books", true);

    expect(snapshot.books.every((book) => book.navigable === false)).toBe(true);
    expect(snapshot.issues.filter((issue) => issue.code === "BOOK_ID_DUPLICATE")).toHaveLength(2);
  });

  it("isolates a failed book folder instead of failing the whole library", async () => {
    class FailingSource extends MemoryCatalogSource {
      override async listFolder(path: string): Promise<SourceEntry[]> {
        if (path === "books/broken") throw new Error("Unreadable folder");
        return super.listFolder(path);
      }
    }
    const source = new FailingSource(
      {
        books: [
          { type: "folder", path: "books/good", name: "good" },
          { type: "folder", path: "books/broken", name: "broken" },
        ],
        "books/good": [
          { type: "file", path: "books/good/index.md", name: "index.md", basename: "index", extension: "md" },
        ],
      },
      { "books/good/index.md": "# Good" },
    );

    const snapshot = await discoverLibrary(source, "books", true);

    expect(snapshot.books.map((book) => book.title)).toEqual(["broken", "Good"]);
    expect(snapshot.issues).toContainEqual(expect.objectContaining({ code: "BOOK_DISCOVERY_FAILED" }));
  });
});
