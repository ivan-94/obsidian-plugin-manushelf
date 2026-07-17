import { describe, expect, it } from "vitest";

import { createLibraryPage, columnsForWidth } from "../../src/ui/library-model";
import type { CatalogBook } from "../../src/catalog/discovery";

function book(id: string, title: string, description = ""): CatalogBook {
  return {
    id,
    rootPath: `books/${id}`,
    title,
    description,
    authors: [],
    tags: [],
    chapterCount: 1,
    entryPath: `books/${id}/index.md`,
    source: "virtual",
    issues: [],
    navigable: true,
  };
}

describe("library view model", () => {
  it("uses leaf width for columns and preserves the first visible book when resizing", () => {
    const books = Array.from({ length: 30 }, (_, index) => book(String(index), `Book ${index}`));

    expect([360, 600, 900, 1280].map(columnsForWidth)).toEqual([2, 3, 4, 6]);
    const wide = createLibraryPage(books, "", 18, 1280, 3);
    const narrow = createLibraryPage(books, "", wide.startIndex, 360, 3);

    expect(wide.books[0]?.id).toBe("18");
    expect(narrow.books[0]?.id).toBe("18");
    expect(narrow.page).toBe(3);
  });
});
