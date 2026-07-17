import type { BookManifest, CatalogIssue, ChapterNode } from "./book-manifest";

export interface VirtualMarkdownFile {
  path: string;
  basename: string;
  content: string;
  frontmatter?: Record<string, unknown>;
}

export interface VirtualBookInput {
  folderPath: string;
  folderName: string;
  index: VirtualMarkdownFile;
  markdownFiles: VirtualMarkdownFile[];
}

export interface VirtualManifestResult {
  value: BookManifest;
  issues: CatalogIssue[];
}

const EXCLUDED_BASENAMES = new Set([
  "index",
  "plan",
  "sources",
  "editorial-review",
  "revision-plan",
  "delivery-checklist",
  "readme",
]);

function stableHash(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}

function withoutFrontmatter(content: string): string {
  const lines = content.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return content;
  const closing = lines.slice(1).findIndex((line) => line.trim() === "---");
  return closing < 0 ? content : lines.slice(closing + 2).join("\n");
}

function firstHeading(content: string): string | undefined {
  const match = withoutFrontmatter(content).match(/^#\s+(.+?)\s*$/m);
  return match?.[1]?.trim();
}

function firstParagraph(content: string): string | undefined {
  const blocks = withoutFrontmatter(content).split(/\n\s*\n/);
  for (const block of blocks) {
    const value = block.trim();
    if (
      value === "" ||
      value.startsWith("#") ||
      value.startsWith("-") ||
      value.startsWith("|") ||
      value.startsWith(">") ||
      value.startsWith("```")
    ) {
      continue;
    }
    return value.replace(/\s+/g, " ");
  }
  return undefined;
}

function chapterLabel(file: VirtualMarkdownFile): string | undefined {
  const index = file.frontmatter?.chapter_index ?? file.frontmatter?.appendix_index;
  if (typeof index === "string" || typeof index === "number") return String(index);
  return (
    file.basename.match(/^(\d+(?:\.\d+)?[A-Za-z]?)-/)?.[1] ??
    file.basename.match(/^appendix-([A-Za-z0-9.]+)-/i)?.[1] ??
    file.basename.match(/^([A-Za-z])-/)?.[1]
  );
}

function isChapter(file: VirtualMarkdownFile, folderPath: string): boolean {
  const relative = file.path.slice(folderPath.length + 1);
  if (!file.path.startsWith(`${folderPath}/`) || relative.includes("/")) return false;
  if (EXCLUDED_BASENAMES.has(file.basename.toLowerCase())) return false;
  const pageType = file.frontmatter?.page_type;
  if (pageType === "book-chapter" || pageType === "book-appendix") return true;
  return chapterLabel(file) !== undefined;
}

function chapterTitle(file: VirtualMarkdownFile): string {
  const frontmatterTitle = file.frontmatter?.title;
  if (typeof frontmatterTitle === "string" && frontmatterTitle.trim() !== "") {
    return frontmatterTitle.trim();
  }
  return firstHeading(file.content) ?? file.basename.replace(/^[^-]+-/, "");
}

export function createVirtualManifest(input: VirtualBookInput): VirtualManifestResult {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  const chapters: ChapterNode[] = input.markdownFiles
    .filter((file) => isChapter(file, input.folderPath))
    .sort((left, right) =>
      collator.compare(chapterLabel(left) ?? left.basename, chapterLabel(right) ?? right.basename),
    )
    .map((file) => ({
      type: "chapter",
      id: `chapter-${stableHash(file.path)}`,
      label: chapterLabel(file),
      title: chapterTitle(file),
      path: file.path.slice(input.folderPath.length + 1),
    }));

  const issues: CatalogIssue[] = [];
  if (chapters.length === 0) {
    issues.push({
      severity: "warning",
      code: "VIRTUAL_MANIFEST_INCOMPLETE",
      filePath: input.index.path,
      message: "No root-level chapter files were inferred; the book entry is still available.",
    });
  }

  return {
    value: {
      schemaVersion: 1,
      id: `virtual-${stableHash(input.folderPath)}`,
      title: firstHeading(input.index.content) ?? input.folderName,
      description: firstParagraph(input.index.content) ?? "No description provided.",
      entry: "index.md",
      chapters,
    },
    issues,
  };
}
