import { describe, expect, it } from "vitest";

import { parseLibraryConfig } from "../../src/catalog/library-config";

describe("parseLibraryConfig", () => {
  it("treats an empty marker file as the default library configuration", () => {
    const result = parseLibraryConfig("", "outputs/books/index.library");

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual({
      schemaVersion: 1,
      root: ".",
      includeUnmanagedBooks: true,
      sort: { by: "order", direction: "asc" },
      rowsPerPage: 3,
    });
  });

  it("rejects a configured root that escapes the marker file directory", () => {
    const result = parseLibraryConfig(
      JSON.stringify({ schemaVersion: 1, root: "../../private" }),
      "outputs/books/index.library",
    );

    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: "PATH_ESCAPES_LIBRARY_ROOT", jsonPointer: "/root" }),
    );
  });

  it("rejects more shelf rows than the renderer supports", () => {
    const result = parseLibraryConfig(
      JSON.stringify({ schemaVersion: 1, rowsPerPage: 4 }),
      "outputs/books/index.library",
    );

    expect(result.ok).toBe(false);
    expect(result.issues).toContainEqual(
      expect.objectContaining({ code: "LIBRARY_SCHEMA_INVALID", jsonPointer: "/rowsPerPage" }),
    );
  });
});
