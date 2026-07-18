import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  discoverLibrary,
  type CatalogSource,
  type SourceEntry,
} from "../../src/catalog/discovery";

const realBooksRoot = process.env.AI_WIKI_BOOKS_ROOT;

class NodeCatalogSource implements CatalogSource {
  async listFolder(path: string): Promise<SourceEntry[]> {
    return readdirSync(path).map((name) => {
      const childPath = join(path, name);
      if (statSync(childPath).isDirectory()) {
        return { type: "folder" as const, path: childPath, name };
      }
      const extension = extname(name).slice(1);
      return {
        type: "file" as const,
        path: childPath,
        name,
        basename: basename(name, extname(name)),
        extension,
      };
    });
  }

  async readText(path: string): Promise<string> {
    return readFileSync(path, "utf8");
  }

  getFrontmatter(): Record<string, unknown> | undefined {
    return undefined;
  }

  fileExists(path: string): boolean {
    return existsSync(path);
  }

  getResourceUrl(): string | undefined {
    return undefined;
  }
}

describe.skipIf(!realBooksRoot)("real AI wiki books", () => {
  it("discovers the five current books with index.md defaults and no chapter inference", async () => {
    const snapshot = await discoverLibrary(new NodeCatalogSource(), realBooksRoot!, true);

    expect(snapshot.books).toHaveLength(5);
    expect(snapshot.books.every((book) => book.chapterCount === 0)).toBe(true);
    expect(snapshot.books.every((book) => book.entryPath?.endsWith("/index.md"))).toBe(true);
  });
});
