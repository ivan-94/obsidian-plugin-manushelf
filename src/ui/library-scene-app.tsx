import type { JSX } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

import type { CatalogBook } from "../catalog/discovery";
import type { ResolvedMotionMode } from "../motion/motion-policy";
import { EMBEDDED_SCENE_ASSETS } from "../scene/embedded-assets";
import { LibraryScene } from "../scene/library-scene";
import type { LibrarySceneTheme, SceneBook } from "../scene/types";
import { createLibraryPage } from "./library-model";
import { toSceneBook } from "./scene-book-adapter";

export interface LibrarySceneAppProps {
  books: CatalogBook[];
  rowsPerPage: number;
  motionMode: ResolvedMotionMode;
  onOpenBook: (book: CatalogBook, openInNewLeaf: boolean) => Promise<void> | void;
}

const OPEN_NAVIGATION_DELAY_MS = 1050;

function resolveSceneTheme(): LibrarySceneTheme {
  if (document.body.classList.contains("theme-dark")) return "dark";
  if (document.body.classList.contains("theme-light")) return "light";
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function SearchIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8" />
      <path d="m15.5 15.5 5 5" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8" />
    </svg>
  );
}

function visiblePages(page: number, pageCount: number): Array<number | "ellipsis"> {
  if (pageCount <= 7) return Array.from({ length: pageCount }, (_, index) => index);
  const values = new Set([0, pageCount - 1, page - 1, page, page + 1]);
  const sorted = [...values].filter((value) => value >= 0 && value < pageCount).sort((a, b) => a - b);
  const result: Array<number | "ellipsis"> = [];
  sorted.forEach((value, index) => {
    const previous = sorted[index - 1];
    if (previous !== undefined && value - previous > 1) result.push("ellipsis");
    result.push(value);
  });
  return result;
}

export function LibrarySceneApp({
  books,
  rowsPerPage,
  motionMode,
  onOpenBook,
}: LibrarySceneAppProps): JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<LibraryScene>();
  const pageBooksRef = useRef<CatalogBook[]>([]);
  const openBookRef = useRef(onOpenBook);
  const busyRef = useRef(false);
  const disposedRef = useRef(false);
  const [query, setQuery] = useState("");
  const [anchorIndex, setAnchorIndex] = useState(0);
  const [width, setWidth] = useState(1024);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string>();
  const [busyBookId, setBusyBookId] = useState<string>();
  const [selectedTitle, setSelectedTitle] = useState<string>();
  const [sceneTheme, setSceneTheme] = useState<LibrarySceneTheme>(resolveSceneTheme);
  const sceneRows = Math.max(1, Math.min(3, rowsPerPage));

  openBookRef.current = onOpenBook;

  useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      const nextWidth = entries[0]?.contentRect.width;
      if (nextWidth && Number.isFinite(nextWidth)) setWidth(nextWidth);
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const update = (): void => setSceneTheme(resolveSceneTheme());
    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    media?.addEventListener?.("change", update);
    return () => {
      observer.disconnect();
      media?.removeEventListener?.("change", update);
    };
  }, []);

  const page = useMemo(
    () => createLibraryPage(books, query, anchorIndex, width, sceneRows),
    [books, query, anchorIndex, width, sceneRows],
  );
  const sceneBooks = useMemo(() => page.books.map(toSceneBook), [page.books]);
  pageBooksRef.current = page.books;

  const openSelectedBook = async (sceneBook: SceneBook, openInNewLeaf: boolean): Promise<void> => {
    if (busyRef.current || sceneBook.navigable === false) return;
    const book = pageBooksRef.current.find((candidate) => candidate.id === sceneBook.id);
    if (!book?.navigable) return;
    busyRef.current = true;
    setBusyBookId(book.id);
    setSelectedTitle(book.title);
    try {
      if (motionMode === "full") {
        await new Promise<void>((resolve) => window.setTimeout(resolve, OPEN_NAVIGATION_DELAY_MS));
      }
      if (!disposedRef.current) await openBookRef.current(book, openInNewLeaf);
    } finally {
      if (!disposedRef.current) {
        sceneRef.current?.select(-1);
        setBusyBookId(undefined);
      }
      busyRef.current = false;
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    disposedRef.current = false;
    const scene = new LibraryScene(canvas, {
      assets: EMBEDDED_SCENE_ASSETS,
      theme: sceneTheme,
      onReady: () => setReady(true),
      onError: (reason) => setError(reason.message),
      onSelect: (book, openInNewLeaf) => {
        void openSelectedBook(book, openInNewLeaf);
      },
    });
    sceneRef.current = scene;
    void scene.initialize(sceneBooks).catch(() => undefined);
    return () => {
      disposedRef.current = true;
      scene.dispose();
      sceneRef.current = undefined;
    };
  }, []);

  useEffect(() => {
    if (ready) sceneRef.current?.setBooks(sceneBooks);
  }, [ready, sceneBooks]);

  useEffect(() => {
    sceneRef.current?.setTheme(sceneTheme);
  }, [sceneTheme]);

  const goToPage = (nextPage: number): void => {
    const clamped = Math.max(0, Math.min(nextPage, page.pageCount - 1));
    setAnchorIndex(clamped * page.pageSize);
  };

  return (
    <div
      ref={rootRef}
      className={`tactile-scene-library${busyBookId ? " is-busy" : ""}`}
      data-scene-ready={ready ? "true" : "false"}
      data-theme={sceneTheme}
      aria-busy={Boolean(busyBookId)}
    >
      <header className="tactile-scene-library__header">
        <label className="tactile-scene-search">
          <SearchIcon />
          <span className="tactile-visually-hidden">搜索图书</span>
          <input
            type="search"
            value={query}
            placeholder="搜索图书"
            onInput={(event) => {
              setQuery(event.currentTarget.value);
              setAnchorIndex(0);
            }}
          />
        </label>
        <nav className="tactile-scene-pagination" aria-label="书库分页">
          <button
            type="button"
            className="tactile-scene-page-arrow"
            aria-label="上一页"
            disabled={page.page === 0}
            onClick={() => goToPage(page.page - 1)}
          >
            ‹
          </button>
          <div className="tactile-scene-page-indicators">
            {visiblePages(page.page, page.pageCount).map((value, index) => value === "ellipsis" ? (
              <span className="tactile-scene-page-ellipsis" key={`ellipsis-${index}`} aria-hidden="true">···</span>
            ) : (
              <button
                type="button"
                className={`tactile-scene-page-dot${value === page.page ? " is-active" : ""}`}
                aria-label={`第 ${value + 1} 页`}
                aria-current={value === page.page ? "page" : undefined}
                key={value}
                onClick={() => goToPage(value)}
              />
            ))}
          </div>
          <button
            type="button"
            className="tactile-scene-page-arrow"
            aria-label="下一页"
            disabled={page.page >= page.pageCount - 1}
            onClick={() => goToPage(page.page + 1)}
          >
            ›
          </button>
        </nav>
      </header>

      <main className="tactile-scene-shell">
        <canvas ref={canvasRef} className="tactile-scene-canvas" aria-hidden="true" />
        {!ready && !error && <div className="tactile-scene-message" role="status">正在布置书架…</div>}
        {error && <div className="tactile-scene-message is-error" role="alert">3D 书架加载失败：{error}</div>}
        {ready && page.books.length === 0 && (
          <div className="tactile-scene-message">{query ? "没有匹配的图书" : "这个目录中还没有可展示的图书"}</div>
        )}
        <ul className="tactile-visually-hidden" aria-label="图书列表">
          {page.books.map((book, index) => (
            <li key={book.id}>
              <button
                type="button"
                disabled={!book.navigable || Boolean(busyBookId)}
                onClick={(event) => {
                  sceneRef.current?.select(index);
                  void openSelectedBook(toSceneBook(book), event.metaKey || event.ctrlKey);
                }}
              >
                打开《{book.title}》
              </button>
            </li>
          ))}
        </ul>
      </main>

      <p className="tactile-visually-hidden" aria-live="polite">
        {selectedTitle ? `已选择《${selectedTitle}》` : `找到 ${page.filteredBooks.length} 本图书`}
      </p>
    </div>
  );
}
