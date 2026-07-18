import type { BookManifest, CatalogIssue } from "./book-manifest";
import { parseBookManifest } from "./book-manifest";
import {
  createVirtualManifest,
  stableBookId,
} from "./virtual-manifest";

export interface SourceFolderEntry {
  type: "folder";
  path: string;
  name: string;
}

export interface SourceFileEntry {
  type: "file";
  path: string;
  name: string;
  basename: string;
  extension: string;
}

export type SourceEntry = SourceFolderEntry | SourceFileEntry;

export interface CatalogSource {
  listFolder(path: string): Promise<SourceEntry[]>;
  readText(path: string): Promise<string>;
  getFrontmatter(path: string): Record<string, unknown> | undefined;
  fileExists(path: string): boolean;
  getResourceUrl(path: string): string | undefined;
}

export interface CatalogBook {
  id: string;
  rootPath: string;
  title: string;
  subtitle?: string;
  description: string;
  authors: string[];
  tags: string[];
  status?: string;
  order?: number;
  updatedAt?: string;
  entryPath?: string;
  coverUrl?: string;
  appearance?: BookManifest["appearance"];
  chapterCount: number;
  source: "manifest" | "virtual";
  issues: CatalogIssue[];
  navigable: boolean;
}

export interface CatalogSnapshot {
  rootPath: string;
  books: CatalogBook[];
  issues: CatalogIssue[];
}

function joinPath(base: string, relative: string): string {
  if (relative === ".") return base;
  return `${base.replace(/\/$/, "")}/${relative.replace(/^\.\//, "")}`;
}

function fallbackCoverUrl(source: CatalogSource, bookRoot: string): string | undefined {
  for (const relative of [
    "cover.webp",
    "cover.png",
    "cover.jpg",
    "cover.jpeg",
    "assets/cover.webp",
    "assets/cover.png",
    "assets/cover.jpg",
    "assets/cover.jpeg",
  ]) {
    const url = source.getResourceUrl(joinPath(bookRoot, relative));
    if (url) return url;
  }
  return undefined;
}

async function recordFromManifest(
  source: CatalogSource,
  bookRoot: string,
  folderName: string,
  manifest: BookManifest,
  existingIssues: CatalogIssue[],
  kind: "manifest" | "virtual",
): Promise<CatalogBook> {
  const issues = [...existingIssues];
  const entryPath = joinPath(bookRoot, manifest.entry);
  const hasEntry = source.fileExists(entryPath);
  if (!hasEntry) {
    issues.push({
      severity: "error",
      code: "ENTRY_NOT_FOUND",
      filePath: `${bookRoot}/manifest.json`,
      jsonPointer: "/entry",
      message: `Book entry does not exist: ${manifest.entry}`,
    });
  }

  const inferred = hasEntry
    ? createVirtualManifest({
        folderPath: bookRoot,
        folderName,
        index: {
          path: entryPath,
          basename: manifest.entry.replace(/\.md$/i, "").split("/").at(-1) ?? "index",
          content: await source.readText(entryPath),
        },
      }).value
    : undefined;

  let coverUrl: string | undefined;
  if (manifest.cover) {
    coverUrl = source.getResourceUrl(joinPath(bookRoot, manifest.cover));
    if (!coverUrl) {
      issues.push({
        severity: "warning",
        code: "COVER_NOT_FOUND",
        filePath: `${bookRoot}/manifest.json`,
        jsonPointer: "/cover",
        message: `Cover file does not exist: ${manifest.cover}`,
      });
    }
  } else {
    coverUrl = fallbackCoverUrl(source, bookRoot);
  }

  return {
    id: manifest.id ?? inferred?.id ?? stableBookId(bookRoot),
    rootPath: bookRoot,
    title: manifest.title ?? inferred?.title ?? folderName,
    subtitle: manifest.subtitle,
    description: manifest.description ?? inferred?.description ?? "No description provided.",
    authors: manifest.authors ?? [],
    tags: manifest.tags ?? [],
    status: manifest.status,
    order: manifest.order,
    updatedAt: manifest.updatedAt,
    entryPath: hasEntry ? entryPath : undefined,
    coverUrl,
    appearance: manifest.appearance,
    chapterCount: 0,
    source: kind,
    issues,
    navigable: hasEntry && !issues.some((issue) => issue.severity === "error"),
  };
}

async function discoverBook(
  source: CatalogSource,
  folder: SourceFolderEntry,
  includeUnmanagedBooks: boolean,
): Promise<CatalogBook | undefined> {
  const entries = await source.listFolder(folder.path);
  const files = entries.filter((entry): entry is SourceFileEntry => entry.type === "file");
  const manifestFile = files.find((file) => file.name === "manifest.json");

  if (manifestFile) {
    const parsed = parseBookManifest(await source.readText(manifestFile.path), folder.path);
    if (!parsed.ok) {
      return {
        id: `invalid-${folder.path}`,
        rootPath: folder.path,
        title: folder.name,
        description: "This book manifest is invalid.",
        authors: [],
        tags: [],
        chapterCount: 0,
        source: "manifest",
        issues: parsed.issues,
        navigable: false,
      };
    }
    return recordFromManifest(source, folder.path, folder.name, parsed.value, parsed.issues, "manifest");
  }

  if (!includeUnmanagedBooks) return undefined;
  const indexFile = files.find((file) => file.name.toLowerCase() === "index.md");
  if (!indexFile) return undefined;

  const index = {
    path: indexFile.path,
    basename: indexFile.basename,
    content: await source.readText(indexFile.path),
    frontmatter: source.getFrontmatter(indexFile.path),
  };
  const virtual = createVirtualManifest({
    folderPath: folder.path,
    folderName: folder.name,
    index,
  });
  return recordFromManifest(source, folder.path, folder.name, virtual.value, virtual.issues, "virtual");
}

export async function discoverLibrary(
  source: CatalogSource,
  rootPath: string,
  includeUnmanagedBooks: boolean,
): Promise<CatalogSnapshot> {
  const entries = await source.listFolder(rootPath);
  const folders = entries.filter((entry): entry is SourceFolderEntry => entry.type === "folder");
  const discovered = await Promise.all(
    folders.map(async (folder): Promise<CatalogBook | undefined> => {
      try {
        return await discoverBook(source, folder, includeUnmanagedBooks);
      } catch (error) {
        const issue: CatalogIssue = {
          severity: "error",
          code: "BOOK_DISCOVERY_FAILED",
          filePath: folder.path,
          message: error instanceof Error ? error.message : String(error),
        };
        return {
          id: stableBookId(folder.path),
          rootPath: folder.path,
          title: folder.name,
          description: "This book could not be read.",
          authors: [],
          tags: [],
          chapterCount: 0,
          source: "virtual",
          issues: [issue],
          navigable: false,
        };
      }
    }),
  );
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const foundBooks = discovered.filter((book): book is CatalogBook => book !== undefined);
  const idCounts = new Map<string, number>();
  foundBooks.forEach((book) => idCounts.set(book.id, (idCounts.get(book.id) ?? 0) + 1));
  const books = foundBooks
    .map((book): CatalogBook => {
      if ((idCounts.get(book.id) ?? 0) < 2) return book;
      const issue: CatalogIssue = {
        severity: "error",
        code: "BOOK_ID_DUPLICATE",
        filePath: `${book.rootPath}/manifest.json`,
        jsonPointer: "/id",
        message: `Book id must be unique within the library: ${book.id}`,
      };
      return { ...book, navigable: false, issues: [...book.issues, issue] };
    })
    .sort((left, right) => collator.compare(left.title, right.title));

  const issues = books.flatMap((book) => book.issues);
  return { rootPath, books, issues };
}
