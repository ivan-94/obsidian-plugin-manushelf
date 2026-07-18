import { describe, expect, it } from "vitest";

import type { CatalogBook } from "../../src/catalog/discovery";
import { toSceneBook } from "../../src/ui/scene-book-adapter";

function book(overrides: Partial<CatalogBook> = {}): CatalogBook {
  return {
    id: "book-1",
    rootPath: "books/book-1",
    title: "实体书",
    description: "",
    authors: ["Ivan"],
    tags: [],
    chapterCount: 1,
    entryPath: "books/book-1/index.md",
    source: "manifest",
    issues: [],
    navigable: true,
    ...overrides,
  };
}

describe("scene book adapter", () => {
  it("keeps leather and paper material declarations", () => {
    expect(toSceneBook(book({ appearance: { material: "leather" } })).material).toBe("leather");
    expect(toSceneBook(book({ appearance: { material: "paper" } })).material).toBe("paper");
  });

  it("maps plain covers to the cloth PBR material and falls back to authors", () => {
    expect(toSceneBook(book({ coverUrl: "app://cover", appearance: { material: "plain", accent: "#123456" } }))).toMatchObject({
      subtitle: "Ivan",
      coverUrl: "app://cover",
      accent: "#123456",
      material: "cloth",
      navigable: true,
    });
  });
});
