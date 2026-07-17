import { type App, normalizePath, TFile, TFolder } from "obsidian";

import type { CatalogSource, SourceEntry } from "../catalog/discovery";

export class VaultCatalogSource implements CatalogSource {
  constructor(private readonly app: App) {}

  async listFolder(path: string): Promise<SourceEntry[]> {
    const folder = path === "/" ? this.app.vault.getRoot() : this.app.vault.getFolderByPath(path);
    if (!folder) throw new Error(`Library folder does not exist: ${path}`);
    return folder.children.map((child) => {
      if (child instanceof TFolder) {
        return { type: "folder", path: child.path, name: child.name };
      }
      if (child instanceof TFile) {
        return {
          type: "file",
          path: child.path,
          name: child.name,
          basename: child.basename,
          extension: child.extension,
        };
      }
      throw new Error(`Unsupported vault entry: ${child.path}`);
    });
  }

  async readText(path: string): Promise<string> {
    const file = this.app.vault.getFileByPath(path);
    if (!file) throw new Error(`File does not exist: ${path}`);
    return this.app.vault.cachedRead(file);
  }

  getFrontmatter(path: string): Record<string, unknown> | undefined {
    const file = this.app.vault.getFileByPath(path);
    if (!file) return undefined;
    return this.app.metadataCache.getFileCache(file)?.frontmatter;
  }

  fileExists(path: string): boolean {
    return this.app.vault.getFileByPath(normalizePath(path)) instanceof TFile;
  }

  getResourceUrl(path: string): string | undefined {
    const file = this.app.vault.getFileByPath(normalizePath(path));
    return file ? this.app.vault.getResourcePath(file) : undefined;
  }
}

export function resolveLibraryRoot(basePath: string, relativeRoot: string): string {
  if (relativeRoot === ".") return basePath || "/";
  return normalizePath(`${basePath === "/" ? "" : basePath}/${relativeRoot}`);
}
