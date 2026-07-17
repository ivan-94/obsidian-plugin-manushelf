import type { BookManifest, CatalogIssue, TocNode } from "./book-manifest";
import { parseBookManifest } from "./book-manifest";
import {
  createVirtualManifest,
  type VirtualMarkdownFile,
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

function countChapters(nodes: TocNode[]): number {
  return nodes.reduce(
    (total, node) => total + (node.type === "chapter" ? 1 : countChapters(node.children)),
    0,
  );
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

function collectChapterPathIssues(
  source: CatalogSource,
  bookRoot: string,
  nodes: TocNode[],
  pointer = "/chapters",
): CatalogIssue[] {
  const issues: CatalogIssue[] = [];
  nodes.forEach((node, index) => {
    const nodePointer = `${pointer}/${index}`;
    if (node.type === "part") {
      issues.push(...collectChapterPathIssues(source, bookRoot, node.children, `${nodePointer}/children`));
      return;
    }
    const path = joinPath(bookRoot, node.path);
    if (!source.fileExists(path)) {
      issues.push({
        severity: "error",
        code: "CHAPTER_NOT_FOUND",
        filePath: `${bookRoot}/manifest.json`,
        jsonPointer: `${nodePointer}/path`,
        message: `Chapter file does not exist: ${node.path}`,
      });
    }
  });
  return issues;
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

function recordFromManifest(
  source: CatalogSource,
  bookRoot: string,
  manifest: BookManifest,
  existingIssues: CatalogIssue[],
  kind: "manifest" | "virtual",
): CatalogBook {
  const issues = [...existingIssues];
  const entryPath = joinPath(bookRoot, manifest.entry);
  if (!source.fileExists(entryPath)) {
    issues.push({
      severity: "error",
      code: "ENTRY_NOT_FOUND",
      filePath: `${bookRoot}/manifest.json`,
      jsonPointer: "/entry",
      message: `Book entry does not exist: ${manifest.entry}`,
    });
  }
  if (kind === "manifest") {
    issues.push(...collectChapterPathIssues(source, bookRoot, manifest.chapters));
  }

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
    id: manifest.id,
    rootPath: bookRoot,
    title: manifest.title,
    subtitle: manifest.subtitle,
    description: manifest.description,
    authors: manifest.authors ?? [],
    tags: manifest.tags ?? [],
    status: manifest.status,
    order: manifest.order,
    updatedAt: manifest.updatedAt,
    entryPath: source.fileExists(entryPath) ? entryPath : undefined,
    coverUrl,
    appearance: manifest.appearance,
    chapterCount: countChapters(manifest.chapters),
    source: kind,
    issues,
    navigable: source.fileExists(entryPath) && !issues.some((issue) => issue.severity === "error"),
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
    return recordFromManifest(source, folder.path, parsed.value, parsed.issues, "manifest");
  }

  if (!includeUnmanagedBooks) return undefined;
  const indexFile = files.find((file) => file.name.toLowerCase() === "index.md");
  if (!indexFile) return undefined;

  const markdownFiles: VirtualMarkdownFile[] = await Promise.all(
    files
      .filter((file) => file.extension.toLowerCase() === "md")
      .map(async (file) => ({
        path: file.path,
        basename: file.basename,
        content: await source.readText(file.path),
        frontmatter: source.getFrontmatter(file.path),
      })),
  );
  const index = markdownFiles.find((file) => file.path === indexFile.path);
  if (!index) return undefined;
  const virtual = createVirtualManifest({
    folderPath: folder.path,
    folderName: folder.name,
    index,
    markdownFiles,
  });
  return recordFromManifest(source, folder.path, virtual.value, virtual.issues, "virtual");
}

export async function discoverLibrary(
  source: CatalogSource,
  rootPath: string,
  includeUnmanagedBooks: boolean,
): Promise<CatalogSnapshot> {
  const entries = await source.listFolder(rootPath);
  const folders = entries.filter((entry): entry is SourceFolderEntry => entry.type === "folder");
  const discovered = await Promise.all(
    folders.map((folder) => discoverBook(source, folder, includeUnmanagedBooks)),
  );
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const books = discovered
    .filter((book): book is CatalogBook => book !== undefined)
    .sort((left, right) => collator.compare(left.title, right.title));

  const issues = books.flatMap((book) => book.issues);
  return { rootPath, books, issues };
}
