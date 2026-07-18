// @vitest-environment jsdom

import { act } from "preact/test-utils";
import { render } from "preact";
import { describe, expect, it, vi } from "vitest";

const sceneHarness = vi.hoisted(() => ({
  instances: [] as Array<{ options: { onReady?: () => void; onSelect?: (book: unknown, openInNewLeaf: boolean) => void } }>,
  resolveOpen: undefined as ((result: "completed" | "cancelled") => void) | undefined,
  cancelCalls: 0,
}));

vi.mock("../../src/scene/embedded-assets", () => ({ EMBEDDED_SCENE_ASSETS: {} }));
vi.mock("../../src/scene/library-scene", () => ({
  LibraryScene: class {
    constructor(_canvas: HTMLCanvasElement, public readonly options: { onReady?: () => void; onSelect?: (book: unknown, openInNewLeaf: boolean) => void }) {
      sceneHarness.instances.push(this);
    }
    initialize(): Promise<void> {
      this.options.onReady?.();
      return Promise.resolve();
    }
    openBook(): Promise<"completed" | "cancelled"> {
      return new Promise((resolve) => { sceneHarness.resolveOpen = resolve; });
    }
    restoreBook(): Promise<void> { return Promise.resolve(); }
    setBooks(): void {}
    setTheme(): void {}
    cancelSelection(): void { sceneHarness.cancelCalls += 1; }
    dispose(): void {}
  },
}));

import type { CatalogBook } from "../../src/catalog/discovery";
import { LibrarySceneApp } from "../../src/ui/library-scene-app";

class TestResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}
  observe(target: Element): void {
    this.callback(
      [{ target, contentRect: { width: 800 } as DOMRectReadOnly } as ResizeObserverEntry],
      this as unknown as ResizeObserver,
    );
  }
  disconnect(): void {}
  unobserve(): void {}
}

globalThis.ResizeObserver = TestResizeObserver as unknown as typeof ResizeObserver;
window.matchMedia = vi.fn().mockReturnValue({
  matches: false,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
});

function book(): CatalogBook {
  return {
    id: "book-one",
    rootPath: "books/book-one",
    title: "Book one",
    description: "Description",
    authors: [],
    tags: [],
    chapterCount: 0,
    entryPath: "books/book-one/index.md",
    coverUrl: "app://vault/books/book-one/cover.webp",
    source: "virtual",
    issues: [],
    navigable: true,
  };
}

describe("LibrarySceneApp accessible renderer", () => {
  it("renders a real-cover list and diagnostics without creating WebGL", async () => {
    const container = document.createElement("div");
    document.body.append(container);

    await act(async () => {
      render(
        <LibrarySceneApp
          books={[book()]}
          issues={[{
            severity: "warning",
            code: "COVER_NOT_FOUND",
            filePath: "books/other/manifest.json",
            message: "Cover is missing",
          }]}
          rowsPerPage={3}
          motionMode="reduced"
          themeSetting="light"
          quality="auto"
          rendererSetting="list"
          onOpenBook={vi.fn()}
        />,
        container,
      );
    });

    expect(container.querySelector(".manushelf-book-list")).not.toBeNull();
    expect(container.querySelector("img")?.getAttribute("src")).toBe(book().coverUrl);
    expect(container.textContent).toContain("Cover is missing");
  });

  it("navigates only after the scene reports that opening completed", async () => {
    sceneHarness.instances.length = 0;
    sceneHarness.resolveOpen = undefined;
    const onOpenBook = vi.fn();
    const container = document.createElement("div");
    document.body.append(container);

    await act(async () => {
      render(
        <LibrarySceneApp
          books={[book()]}
          issues={[]}
          rowsPerPage={3}
          motionMode="full"
          themeSetting="light"
          quality="auto"
          rendererSetting="auto"
          onOpenBook={onOpenBook}
        />,
        container,
      );
    });

    const instance = sceneHarness.instances[0];
    expect(instance).toBeDefined();
    await act(async () => {
      instance!.options.onSelect?.({ id: "book-one", title: "Book one", navigable: true }, false);
      await Promise.resolve();
    });
    expect(onOpenBook).not.toHaveBeenCalled();

    await act(async () => {
      sceneHarness.resolveOpen?.("completed");
      await Promise.resolve();
    });
    expect(onOpenBook).toHaveBeenCalledOnce();
  });

  it("keeps selection locked until an Escape cancellation settles", async () => {
    sceneHarness.instances.length = 0;
    sceneHarness.resolveOpen = undefined;
    sceneHarness.cancelCalls = 0;
    const container = document.createElement("div");
    document.body.append(container);

    await act(async () => {
      render(
        <LibrarySceneApp
          books={[book()]}
          issues={[]}
          rowsPerPage={3}
          motionMode="full"
          themeSetting="light"
          quality="auto"
          rendererSetting="auto"
          onOpenBook={vi.fn()}
        />,
        container,
      );
    });
    const instance = sceneHarness.instances[0];
    await act(async () => {
      instance!.options.onSelect?.({ id: "book-one", title: "Book one", navigable: true }, false);
      await Promise.resolve();
    });

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      await Promise.resolve();
    });
    expect(sceneHarness.cancelCalls).toBeGreaterThan(0);
    expect(container.querySelector<HTMLButtonElement>(".manushelf-semantic-books button")?.disabled).toBe(true);

    await act(async () => {
      sceneHarness.resolveOpen?.("cancelled");
      await Promise.resolve();
    });
    expect(container.querySelector<HTMLButtonElement>(".manushelf-semantic-books button")?.disabled).toBe(false);
  });
});
