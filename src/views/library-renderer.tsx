import type { App, WorkspaceLeaf } from "obsidian";
import { render } from "preact";

import type { CatalogBook, CatalogSnapshot } from "../catalog/discovery";
import { discoverLibrary } from "../catalog/discovery";
import type { LibraryConfig } from "../catalog/library-config";
import { resolveMotionMode } from "../motion/motion-policy";
import { VaultCatalogSource } from "../platform/vault-catalog-source";
import type { ManushelfSettings } from "../settings-model";
import { LibrarySceneApp } from "../ui/library-scene-app";

function sortBooks(books: CatalogBook[], config: LibraryConfig): CatalogBook[] {
  const direction = config.sort.direction === "desc" ? -1 : 1;
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  return [...books].sort((left, right) => {
    let result = 0;
    if (config.sort.by === "order") {
      result = (left.order ?? Number.MAX_SAFE_INTEGER) - (right.order ?? Number.MAX_SAFE_INTEGER);
      if (result === 0) result = collator.compare(left.title, right.title);
    } else if (config.sort.by === "updatedAt") {
      result = collator.compare(left.updatedAt ?? "", right.updatedAt ?? "");
    } else {
      result = collator.compare(left.title, right.title);
    }
    return result * direction;
  });
}

function LoadingView(): preact.JSX.Element {
  return (
    <div className="tactile-library-status" role="status">
      <p>正在整理书架…</p>
    </div>
  );
}

function ErrorView({ title, messages }: { title: string; messages: string[] }): preact.JSX.Element {
  return (
    <div className="tactile-library-status is-error" role="alert">
      <h3>{title}</h3>
      {messages.map((message) => <p key={message}>{message}</p>)}
    </div>
  );
}

export class LibraryRenderer {
  private readonly source: VaultCatalogSource;
  private rootPath?: string;
  private sourcePath = "";
  private config?: LibraryConfig;
  private refreshTimer?: number;
  private requestId = 0;
  private latestSnapshot?: CatalogSnapshot;

  constructor(
    private readonly app: App,
    private readonly leaf: WorkspaceLeaf,
    private readonly container: HTMLElement,
    private readonly getSettings: () => ManushelfSettings,
  ) {
    this.source = new VaultCatalogSource(app);
  }

  async setLibrary(rootPath: string, sourcePath: string, config: LibraryConfig): Promise<void> {
    this.rootPath = rootPath;
    this.sourcePath = sourcePath;
    this.config = config;
    await this.refresh();
  }

  showFatal(title: string, messages: string[]): void {
    render(<ErrorView title={title} messages={messages} />, this.container);
  }

  isAffected(path: string): boolean {
    if (path === this.sourcePath) return true;
    if (!this.rootPath) return false;
    if (this.rootPath === "/") return true;
    return path === this.rootPath || path.startsWith(`${this.rootPath}/`);
  }

  scheduleRefresh(): void {
    if (this.refreshTimer !== undefined) window.clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(() => {
      this.refreshTimer = undefined;
      void this.refresh();
    }, 120);
  }

  refreshSettings(): void {
    if (this.latestSnapshot && this.config) this.renderSnapshot(this.latestSnapshot, this.config);
  }

  async refresh(): Promise<void> {
    const rootPath = this.rootPath;
    const config = this.config;
    if (!rootPath || !config) return;
    const currentRequest = ++this.requestId;
    if (!this.latestSnapshot) render(<LoadingView />, this.container);

    try {
      const snapshot = await discoverLibrary(this.source, rootPath, config.includeUnmanagedBooks);
      if (currentRequest !== this.requestId) return;
      this.latestSnapshot = { ...snapshot, books: sortBooks(snapshot.books, config) };
      this.renderSnapshot(this.latestSnapshot, config);
    } catch (error) {
      if (currentRequest !== this.requestId) return;
      this.showFatal("无法打开书库", [error instanceof Error ? error.message : String(error)]);
    }
  }

  private renderSnapshot(snapshot: CatalogSnapshot, config: LibraryConfig): void {
    const systemReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    const settings = this.getSettings();
    const motionMode = resolveMotionMode(settings.motion, systemReduced);
    render(
      <LibrarySceneApp
        books={snapshot.books}
        issues={snapshot.issues}
        rowsPerPage={config.rowsPerPage}
        motionMode={motionMode}
        themeSetting={settings.theme}
        quality={settings.quality}
        rendererSetting={settings.renderer}
        onOpenBook={(book, openInNewLeaf) => this.openBook(book, openInNewLeaf)}
      />,
      this.container,
    );
  }

  private async openBook(book: CatalogBook, openInNewLeaf: boolean): Promise<void> {
    if (!book.entryPath) return;
    const shouldOpenNew = openInNewLeaf || this.getSettings().openBehavior === "new";
    await this.app.workspace.openLinkText(book.entryPath, this.sourcePath, shouldOpenNew);
  }

  dispose(): void {
    this.requestId += 1;
    this.latestSnapshot = undefined;
    if (this.refreshTimer !== undefined) window.clearTimeout(this.refreshTimer);
    render(null, this.container);
  }
}
