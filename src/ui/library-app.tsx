import type { JSX } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";

import type { CatalogBook } from "../catalog/discovery";
import { createLibraryPage } from "./library-model";

export interface LibraryAppProps {
  books: CatalogBook[];
  rowsPerPage: number;
  onOpenBook: (
    book: CatalogBook,
    sourceElement: HTMLElement,
    openInNewLeaf: boolean,
  ) => Promise<void> | void;
}

const FALLBACK_ACCENTS = ["#61766b", "#667a91", "#a66f5d", "#8b7959", "#6f7186"];

function stableAccent(book: CatalogBook): string {
  if (book.appearance?.accent) return book.appearance.accent;
  let hash = 0;
  for (const character of book.id) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return FALLBACK_ACCENTS[hash % FALLBACK_ACCENTS.length] ?? FALLBACK_ACCENTS[0]!;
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

function BookCard({
  book,
  busy,
  onOpen,
}: {
  book: CatalogBook;
  busy: boolean;
  onOpen: (book: CatalogBook, element: HTMLElement, openInNewLeaf: boolean) => void;
}): JSX.Element {
  const accent = stableAccent(book);
  const label = book.navigable ? `打开《${book.title}》` : `《${book.title}》不可打开`;
  const style = { "--book-accent": accent } as JSX.CSSProperties;

  return (
    <li className="tactile-book-slot">
      <button
        type="button"
        className={`tactile-book-action${book.navigable ? "" : " is-invalid"}`}
        aria-label={label}
        aria-describedby={book.issues.length > 0 ? `book-issue-${book.id}` : undefined}
        disabled={!book.navigable || busy}
        title={book.title}
        style={style}
        onClick={(event) => onOpen(book, event.currentTarget, event.metaKey || event.ctrlKey)}
      >
        <span className="tactile-book-visual" aria-hidden="true">
          <span className="tactile-book-body">
            <span className="tactile-book-pages" />
            <span className="tactile-book-spine" />
            <span className="tactile-book-front">
              <span className="tactile-book-front-face">
                {book.coverUrl ? (
                  <img src={book.coverUrl} alt="" draggable={false} />
                ) : (
                  <span className="tactile-generated-cover">
                    <span className="tactile-generated-cover__ornament" />
                    <span className="tactile-generated-cover__title">{book.title}</span>
                    {book.authors.length > 0 && (
                      <span className="tactile-generated-cover__author">{book.authors.join(" · ")}</span>
                    )}
                  </span>
                )}
                {!book.navigable && <span className="tactile-book-error-mark">!</span>}
              </span>
              <span className="tactile-book-front-back" />
            </span>
          </span>
        </span>
        <span className="tactile-book-tooltip">{book.title}</span>
      </button>
      {book.issues.length > 0 && (
        <span id={`book-issue-${book.id}`} className="tactile-visually-hidden">
          {book.issues.map((issue) => issue.message).join("；")}
        </span>
      )}
    </li>
  );
}

export function LibraryApp({ books, rowsPerPage, onOpenBook }: LibraryAppProps): JSX.Element {
  const rootRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [anchorIndex, setAnchorIndex] = useState(0);
  const [width, setWidth] = useState(1024);
  const [busyBookId, setBusyBookId] = useState<string>();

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

  const page = useMemo(
    () => createLibraryPage(books, query, anchorIndex, width, rowsPerPage),
    [books, query, anchorIndex, width, rowsPerPage],
  );
  const rows = useMemo(() => {
    const result: CatalogBook[][] = [];
    for (let index = 0; index < page.books.length; index += page.columns) {
      result.push(page.books.slice(index, index + page.columns));
    }
    if (result.length > 0) {
      while (result.length < rowsPerPage) result.push([]);
    }
    return result;
  }, [page.books, page.columns, rowsPerPage]);

  const openBook = async (
    book: CatalogBook,
    sourceElement: HTMLElement,
    openInNewLeaf: boolean,
  ): Promise<void> => {
    if (!book.navigable || busyBookId) return;
    setBusyBookId(book.id);
    try {
      await onOpenBook(book, sourceElement, openInNewLeaf);
    } finally {
      setBusyBookId(undefined);
    }
  };

  const goToPage = (nextPage: number): void => {
    const clamped = Math.max(0, Math.min(nextPage, page.pageCount - 1));
    setAnchorIndex(clamped * page.pageSize);
  };

  const rootStyle = { "--library-columns": page.columns } as JSX.CSSProperties;

  return (
    <div ref={rootRef} className="tactile-library" style={rootStyle}>
      <header className="tactile-library-search">
        <label className="tactile-search-field">
          <span className="tactile-search-icon" aria-hidden="true" />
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
      </header>

      <main className="tactile-shelf-frame">
        <div className="tactile-shelf-backdrop">
          {rows.length > 0 ? (
            rows.map((row, rowIndex) => (
              <ul
                className="tactile-shelf-row"
                key={`${page.startIndex}-${rowIndex}`}
                aria-hidden={row.length === 0 ? "true" : undefined}
              >
                {row.map((book) => (
                  <BookCard
                    key={book.id}
                    book={book}
                    busy={busyBookId === book.id}
                    onOpen={(selected, element, openInNewLeaf) => {
                      void openBook(selected, element, openInNewLeaf);
                    }}
                  />
                ))}
              </ul>
            ))
          ) : (
            <div className="tactile-library-empty">
              <div className="tactile-library-empty__book" aria-hidden="true" />
              <p>{query ? "没有匹配的图书" : "这个目录中还没有可展示的图书"}</p>
            </div>
          )}
        </div>
      </main>

      <p className="tactile-visually-hidden" aria-live="polite">
        找到 {page.filteredBooks.length} 本图书
      </p>

      <nav className="tactile-pagination" aria-label="书库分页">
        <button
          type="button"
          className="tactile-page-arrow"
          aria-label="上一页"
          disabled={page.page === 0}
          onClick={() => goToPage(page.page - 1)}
        >
          ‹
        </button>
        <div className="tactile-page-indicators">
          {visiblePages(page.page, page.pageCount).map((value, index) =>
            value === "ellipsis" ? (
              <span className="tactile-page-ellipsis" key={`ellipsis-${index}`} aria-hidden="true">
                ···
              </span>
            ) : (
              <button
                type="button"
                className={`tactile-page-dot${value === page.page ? " is-active" : ""}`}
                aria-label={`第 ${value + 1} 页`}
                aria-current={value === page.page ? "page" : undefined}
                key={value}
                onClick={() => goToPage(value)}
              />
            ),
          )}
        </div>
        <button
          type="button"
          className="tactile-page-arrow"
          aria-label="下一页"
          disabled={page.page >= page.pageCount - 1}
          onClick={() => goToPage(page.page + 1)}
        >
          ›
        </button>
      </nav>
    </div>
  );
}
