// @vitest-environment jsdom

import { act } from "preact/test-utils";
import { render } from "preact";
import { describe, expect, it, vi } from "vitest";

import type { CatalogBook } from "../../src/catalog/discovery";
import { LibraryApp } from "../../src/ui/library-app";

class TestResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}

  observe(target: Element): void {
    this.callback(
      [{ target, contentRect: { width: 360 } as DOMRectReadOnly } as ResizeObserverEntry],
      this as unknown as ResizeObserver,
    );
  }

  disconnect(): void {}
  unobserve(): void {}
}

globalThis.ResizeObserver = TestResizeObserver as unknown as typeof ResizeObserver;

function book(id: string, title: string): CatalogBook {
  return {
    id,
    rootPath: `books/${id}`,
    title,
    description: `${title} description`,
    authors: [],
    tags: [],
    chapterCount: 1,
    entryPath: `books/${id}/index.md`,
    source: "virtual",
    issues: [],
    navigable: true,
  };
}

describe("LibraryApp", () => {
  it("keeps the configured number of physical shelf rows when a page is sparse", async () => {
    const container = document.createElement("div");
    document.body.append(container);

    await act(async () => {
      render(
        <LibraryApp books={[book("alpha", "Alpha systems")]} rowsPerPage={3} onOpenBook={vi.fn()} />,
        container,
      );
    });

    expect(container.querySelectorAll(".tactile-shelf-row")).toHaveLength(3);
  });

  it("renders separate outside and inside cover faces for the opening hinge", async () => {
    const container = document.createElement("div");
    document.body.append(container);

    await act(async () => {
      render(
        <LibraryApp books={[book("alpha", "Alpha systems")]} rowsPerPage={3} onOpenBook={vi.fn()} />,
        container,
      );
    });

    expect(container.querySelector(".tactile-book-front-face")).not.toBeNull();
    expect(container.querySelector(".tactile-book-front-back")).not.toBeNull();
  });

  it("filters visible books through the only top-level search control", async () => {
    const container = document.createElement("div");
    document.body.append(container);

    await act(async () => {
      render(
        <LibraryApp
          books={[book("alpha", "Alpha systems"), book("beta", "Beta networks")]}
          rowsPerPage={3}
          onOpenBook={vi.fn()}
        />,
        container,
      );
    });

    const input = container.querySelector<HTMLInputElement>('input[type="search"]');
    expect(input).not.toBeNull();
    await act(async () => {
      input!.value = "Beta";
      input!.dispatchEvent(new Event("input", { bubbles: true }));
    });

    expect([...container.querySelectorAll(".tactile-book-action")].map((element) => element.getAttribute("aria-label"))).toEqual([
      "打开《Beta networks》",
    ]);
    expect(container.querySelector('[aria-label="设置"]')).toBeNull();
  });
});
