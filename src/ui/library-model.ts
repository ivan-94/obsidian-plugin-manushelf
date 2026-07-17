import type { CatalogBook } from "../catalog/discovery";

export interface LibraryPage {
  books: CatalogBook[];
  filteredBooks: CatalogBook[];
  columns: 2 | 3 | 4 | 6;
  pageSize: number;
  page: number;
  pageCount: number;
  startIndex: number;
}

export function columnsForWidth(width: number): 2 | 3 | 4 | 6 {
  if (width < 480) return 2;
  if (width < 720) return 3;
  if (width < 1024) return 4;
  return 6;
}

function searchableText(book: CatalogBook): string {
  return [book.title, book.subtitle, book.description, ...book.authors, ...book.tags]
    .filter(Boolean)
    .join(" ")
    .normalize("NFKC")
    .toLocaleLowerCase();
}

export function createLibraryPage(
  books: CatalogBook[],
  query: string,
  anchorIndex: number,
  width: number,
  rowsPerPage: number,
): LibraryPage {
  const normalizedQuery = query.trim().normalize("NFKC").toLocaleLowerCase();
  const filteredBooks = normalizedQuery
    ? books.filter((book) => searchableText(book).includes(normalizedQuery))
    : books;
  const columns = columnsForWidth(width);
  const pageSize = columns * rowsPerPage;
  const pageCount = Math.max(1, Math.ceil(filteredBooks.length / pageSize));
  const safeAnchor = Math.max(0, Math.min(anchorIndex, Math.max(0, filteredBooks.length - 1)));
  const page = Math.min(pageCount - 1, Math.floor(safeAnchor / pageSize));
  const startIndex = page * pageSize;

  return {
    books: filteredBooks.slice(startIndex, startIndex + pageSize),
    filteredBooks,
    columns,
    pageSize,
    page,
    pageCount,
    startIndex,
  };
}
