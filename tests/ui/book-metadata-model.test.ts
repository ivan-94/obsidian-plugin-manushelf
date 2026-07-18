import { describe, expect, it } from "vitest";

import { createBookMetadataOverrides } from "../../src/ui/book-metadata-model";

describe("createBookMetadataOverrides", () => {
  it("keeps a fully prefilled form automatic when the user does not change discovered values", () => {
    expect(createBookMetadataOverrides(
      {
        title: "Discovered title",
        description: "Discovered description",
        cover: "cover.webp",
        entry: "index.md",
      },
      {
        title: "Discovered title",
        description: "Discovered description",
        cover: "cover.webp",
        entry: "index.md",
      },
    )).toEqual({});
  });

  it("writes only values that differ from automatic discovery", () => {
    expect(createBookMetadataOverrides(
      {
        title: "Discovered title",
        description: "A user-written description",
        cover: "art/custom-cover.png",
        entry: "index.md",
      },
      {
        title: "Discovered title",
        description: "Discovered description",
        cover: "cover.webp",
        entry: "index.md",
      },
    )).toEqual({
      description: "A user-written description",
      cover: "art/custom-cover.png",
    });
  });
});
