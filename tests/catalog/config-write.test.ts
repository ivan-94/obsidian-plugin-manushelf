import { describe, expect, it } from "vitest";

import {
  serializeLibraryConfig,
  updateBookEntryContent,
  updateBookMetadataContent,
} from "../../src/catalog/config-write";
import type { LibraryConfig } from "../../src/catalog/library-config";

describe("updateBookEntryContent", () => {
  it("does not create a manifest when the default index.md entry is already sufficient", () => {
    expect(updateBookEntryContent(undefined, "index.md", "books/example")).toEqual({
      ok: true,
      content: undefined,
    });
  });

  it("creates the smallest valid manifest for a non-default entry", () => {
    const result = updateBookEntryContent(undefined, "reader/start.md", "books/example");

    expect(result).toEqual({
      ok: true,
      content: '{\n  "schemaVersion": 1,\n  "entry": "reader/start.md"\n}\n',
    });
  });

  it("preserves unknown fields and removes an explicit entry when returning to index.md", () => {
    const result = updateBookEntryContent(
      '{"schemaVersion":1,"entry":"start.md","future":{"keep":true}}',
      "index.md",
      "books/example",
    );

    expect(result).toEqual({
      ok: true,
      content: '{\n  "schemaVersion": 1,\n  "future": {\n    "keep": true\n  }\n}\n',
    });
  });

  it.each(["../outside.md", "/absolute.md", "notes.txt"])(
    "rejects an unsafe or non-Markdown entry: %s",
    (entry) => {
      expect(updateBookEntryContent(undefined, entry, "books/example")).toEqual(
        expect.objectContaining({ ok: false }),
      );
    },
  );
});

describe("updateBookMetadataContent", () => {
  it("creates a manifest containing user-defined display metadata and entry", () => {
    const result = updateBookMetadataContent(
      undefined,
      {
        title: "A deliberately named book",
        description: "A description chosen by the reader.",
        cover: "art/cover.avif",
        entry: "chapters/01-start.md",
      },
      "books/example",
    );

    expect(result).toEqual({
      ok: true,
      content: '{\n  "schemaVersion": 1,\n  "title": "A deliberately named book",\n  "description": "A description chosen by the reader.",\n  "cover": "art/cover.avif",\n  "entry": "chapters/01-start.md"\n}\n',
    });
  });

  it("restores automatic fields while preserving metadata the editor does not own", () => {
    const result = updateBookMetadataContent(
      '{"schemaVersion":1,"title":"Old","description":"Old description","cover":"old.png","entry":"start.md","authors":["Ivan"],"future":{"keep":true}}',
      {},
      "books/example",
    );

    expect(result).toEqual({
      ok: true,
      content: '{\n  "schemaVersion": 1,\n  "authors": [\n    "Ivan"\n  ],\n  "future": {\n    "keep": true\n  }\n}\n',
    });
  });
});

describe("serializeLibraryConfig", () => {
  it("writes a complete deterministic .library file", () => {
    const config: LibraryConfig = {
      schemaVersion: 1,
      title: "Engineering books",
      root: ".",
      includeUnmanagedBooks: true,
      sort: { by: "title", direction: "asc" },
      rowsPerPage: 2,
    };

    expect(serializeLibraryConfig(config)).toBe(
      '{\n  "schemaVersion": 1,\n  "title": "Engineering books",\n  "root": ".",\n  "includeUnmanagedBooks": true,\n  "sort": {\n    "by": "title",\n    "direction": "asc"\n  },\n  "rowsPerPage": 2\n}\n',
    );
  });
});
