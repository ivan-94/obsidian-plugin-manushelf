import type { JSX } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

import type { CatalogBook } from "../catalog/discovery";
import type { CatalogIssue } from "../catalog/book-manifest";
import type { ResolvedMotionMode } from "../motion/motion-policy";
import { EMBEDDED_SCENE_ASSETS } from "../scene/embedded-assets";
import { LibraryScene } from "../scene/library-scene";
import type { LibrarySceneTheme, SceneBook } from "../scene/types";
import type { RendererSetting, RenderingQuality, ThemeSetting } from "../settings-model";
import { createLibraryPage } from "./library-model";
import { toSceneBook } from "./scene-book-adapter";

export interface LibrarySceneAppProps {
  books: CatalogBook[];
  issues: CatalogIssue[];
  rowsPerPage: number;
  motionMode: ResolvedMotionMode;
  themeSetting: ThemeSetting;
  quality: RenderingQuality;
  rendererSetting: RendererSetting;
  onOpenBook: (book: CatalogBook, openInNewLeaf: boolean) => Promise<void> | void;
}

function resolveSceneTheme(setting: ThemeSetting): LibrarySceneTheme {
  if (setting === "dark" || setting === "light") return setting;
  if (setting === "obsidian") {
    if (document.body.classList.contains("theme-dark")) return "dark";
    if (document.body.classList.contains("theme-light")) return "light";
  }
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

function BookList({
  books,
  listMode,
  busy,
  onOpen,
}: {
  books: CatalogBook[];
  listMode: boolean;
  busy: boolean;
  onOpen: (book: CatalogBook, openInNewLeaf: boolean) => void;
}): JSX.Element {
  const onKeyDown = (event: JSX.TargetedKeyboardEvent<HTMLUListElement>): void => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight" && event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)")];
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (current < 0 || buttons.length === 0) return;
    event.preventDefault();
    const delta = event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 1;
    buttons[(current + delta + buttons.length) % buttons.length]?.focus();
  };

  return (
    <ul
      className={listMode ? "manushelf-book-list" : "manushelf-semantic-books"}
      aria-label="图书列表"
      onKeyDown={onKeyDown}
    >
      {books.map((book) => (
        <li key={book.id}>
          <button
            type="button"
            disabled={!book.navigable || busy}
            aria-label={`打开《${book.title}》`}
            onClick={(event) => onOpen(book, event.metaKey || event.ctrlKey)}
          >
            {listMode && (
              book.coverUrl
                ? <img src={book.coverUrl} alt="" loading="lazy" />
                : <span className="manushelf-book-list__placeholder" aria-hidden="true">{book.title.slice(0, 1)}</span>
            )}
            <span>{book.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export function LibrarySceneApp({
  books,
  issues,
  rowsPerPage,
  motionMode,
  themeSetting,
  quality,
  rendererSetting,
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
  const [sceneError, setSceneError] = useState<string>();
  const [busyBookId, setBusyBookId] = useState<string>();
  const [selectedTitle, setSelectedTitle] = useState<string>();
  const [sceneTheme, setSceneTheme] = useState<LibrarySceneTheme>(() => resolveSceneTheme(themeSetting));
  const sceneRows = Math.max(1, Math.min(3, rowsPerPage));
  const listMode = rendererSetting === "list" || Boolean(sceneError);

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
    const update = (): void => setSceneTheme(resolveSceneTheme(themeSetting));
    const observer = new MutationObserver(update);
    observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
    media?.addEventListener?.("change", update);
    update();
    return () => {
      observer.disconnect();
      media?.removeEventListener?.("change", update);
    };
  }, [themeSetting]);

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
      const result = await sceneRef.current?.openBook(book.id, motionMode);
      if (result === "cancelled" || disposedRef.current) return;
      await openBookRef.current(book, openInNewLeaf);
    } finally {
      if (!disposedRef.current) {
        await sceneRef.current?.restoreBook(book.id, motionMode);
        setBusyBookId(undefined);
        setSelectedTitle(undefined);
      }
      busyRef.current = false;
    }
  };

  useEffect(() => {
    if (rendererSetting === "list") {
      disposedRef.current = false;
      setReady(true);
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    disposedRef.current = false;
    setReady(false);
    setSceneError(undefined);
    let scene: LibraryScene;
    try {
      scene = new LibraryScene(canvas, {
        assets: EMBEDDED_SCENE_ASSETS,
        theme: sceneTheme,
        quality,
        onReady: () => { if (!disposedRef.current) setReady(true); },
        onError: (reason) => { if (!disposedRef.current) setSceneError(reason.message); },
        onSelect: (book, openInNewLeaf) => { void openSelectedBook(book, openInNewLeaf); },
      });
    } catch (error) {
      setSceneError(error instanceof Error ? error.message : String(error));
      setReady(true);
      return;
    }
    sceneRef.current = scene;
    void scene.initialize(sceneBooks).catch((error) => {
      if (!disposedRef.current) setSceneError(error instanceof Error ? error.message : String(error));
    });
    return () => {
      disposedRef.current = true;
      scene.cancelSelection("view-disposed");
      scene.dispose();
      sceneRef.current = undefined;
    };
  }, [rendererSetting, quality]);

  useEffect(() => {
    if (ready && !listMode) sceneRef.current?.setBooks(sceneBooks);
  }, [ready, listMode, sceneBooks]);

  useEffect(() => {
    if (!sceneError) return;
    const scene = sceneRef.current;
    sceneRef.current = undefined;
    scene?.cancelSelection("webgl-fallback");
    scene?.dispose();
    disposedRef.current = false;
    setReady(true);
  }, [sceneError]);

  useEffect(() => {
    sceneRef.current?.setTheme(sceneTheme);
  }, [sceneTheme]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      sceneRef.current?.cancelSelection("escape");
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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
      data-renderer={listMode ? "list" : "3d"}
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
          <button type="button" className="tactile-scene-page-arrow" aria-label="上一页" disabled={page.page === 0} onClick={() => goToPage(page.page - 1)}>‹</button>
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
          <button type="button" className="tactile-scene-page-arrow" aria-label="下一页" disabled={page.page >= page.pageCount - 1} onClick={() => goToPage(page.page + 1)}>›</button>
        </nav>
      </header>

      <main className="tactile-scene-shell">
        {!listMode && <canvas ref={canvasRef} className="tactile-scene-canvas" aria-hidden="true" />}
        {!ready && !sceneError && <div className="tactile-scene-message" role="status">正在布置书架…</div>}
        {sceneError && <div className="manushelf-fallback-note" role="status">3D 书架不可用，已切换为封面列表：{sceneError}</div>}
        {ready && page.books.length === 0 && <div className="tactile-scene-message">{query ? "没有匹配的图书" : "这个目录中还没有可展示的图书"}</div>}
        <BookList
          books={page.books}
          listMode={listMode}
          busy={Boolean(busyBookId)}
          onOpen={(book, openInNewLeaf) => { void openSelectedBook(toSceneBook(book), openInNewLeaf); }}
        />
        {issues.length > 0 && (
          <aside className="manushelf-diagnostics" role="status" aria-label="书库诊断">
            <strong>{issues.filter((issue) => issue.severity === "error").length} 个错误，{issues.filter((issue) => issue.severity === "warning").length} 个提醒</strong>
            <span>{issues[0]?.message}</span>
          </aside>
        )}
      </main>

      <p className="tactile-visually-hidden" aria-live="polite">
        {selectedTitle ? `已选择《${selectedTitle}》` : `找到 ${page.filteredBooks.length} 本图书`}
      </p>
    </div>
  );
}
