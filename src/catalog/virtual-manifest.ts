import type { BookManifest, CatalogIssue } from "./book-manifest";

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
  /** Kept for source compatibility. Manushelf never infers or configures chapters. */
  markdownFiles?: VirtualMarkdownFile[];
}

export interface VirtualManifestResult {
  value: BookManifest;
  issues: CatalogIssue[];
}

export function stableBookId(folderPath: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < folderPath.length; index += 1) {
    hash ^= folderPath.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `book-${(hash >>> 0).toString(36)}`;
}

function withoutFrontmatter(content: string): string {
  const lines = content.split(/\r?\n/);
  if (lines[0]?.trim() !== "---") return content;
  const closing = lines.slice(1).findIndex((line) => line.trim() === "---");
  return closing < 0 ? content : lines.slice(closing + 2).join("\n");
}

export function inferBookTitle(content: string, fallback: string): string {
  const match = withoutFrontmatter(content).match(/^#\s+(.+?)\s*$/m);
  return match?.[1]?.trim() || fallback;
}

export function inferBookDescription(content: string): string {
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
  return "No description provided.";
}

export function createVirtualManifest(input: VirtualBookInput): VirtualManifestResult {
  const entry = input.index.path.startsWith(`${input.folderPath}/`)
    ? input.index.path.slice(input.folderPath.length + 1)
    : "index.md";
  return {
    value: {
      schemaVersion: 1,
      id: stableBookId(input.folderPath),
      title: inferBookTitle(input.index.content, input.folderName),
      description: inferBookDescription(input.index.content),
      entry,
      entryConfigured: false,
      chapters: [],
    },
    issues: [],
  };
}
