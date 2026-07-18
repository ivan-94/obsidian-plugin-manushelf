import {
  Component,
  FileView,
  ItemView,
  normalizePath,
  TFile,
  TFolder,
  type App,
  type TAbstractFile,
  type ViewStateResult,
  type WorkspaceLeaf,
} from "obsidian";

import { parseLibraryConfig, type LibraryConfig } from "../catalog/library-config";
import { resolveLibraryRoot } from "../platform/vault-catalog-source";
import type { ManushelfSettings } from "../settings-model";
import { LibraryRenderer } from "./library-renderer";

export const LIBRARY_FILE_VIEW = "tactile-library-file";
export const LIBRARY_FOLDER_VIEW = "tactile-library-folder";

function registerCatalogEvents(
  component: Component,
  app: App,
  getRenderer: () => LibraryRenderer | undefined,
): void {
  const changed = (file: TAbstractFile): void => {
    const renderer = getRenderer();
    if (renderer?.isAffected(file.path)) renderer.scheduleRefresh();
  };
  component.registerEvent(app.vault.on("create", changed));
  component.registerEvent(app.vault.on("modify", changed));
  component.registerEvent(app.vault.on("delete", changed));
  component.registerEvent(
    app.vault.on("rename", (file, oldPath) => {
      const renderer = getRenderer();
      if (renderer?.isAffected(file.path) || renderer?.isAffected(oldPath)) renderer.scheduleRefresh();
    }),
  );
}

function defaultConfig(): LibraryConfig {
  return {
    schemaVersion: 1,
    root: ".",
    includeUnmanagedBooks: true,
    sort: { by: "order", direction: "asc" },
    rowsPerPage: 3,
  };
}

abstract class LibraryViewSupport {
  protected renderer?: LibraryRenderer;

  protected createRenderer(
    app: App,
    leaf: WorkspaceLeaf,
    contentEl: HTMLElement,
    getSettings: () => ManushelfSettings,
  ): LibraryRenderer {
    this.renderer?.dispose();
    this.renderer = new LibraryRenderer(app, leaf, contentEl, getSettings);
    return this.renderer;
  }

  protected disposeRenderer(): void {
    this.renderer?.dispose();
    this.renderer = undefined;
  }
}

export class LibraryFileView extends FileView {
  private readonly support = new (class extends LibraryViewSupport {
    create = this.createRenderer.bind(this);
    dispose = this.disposeRenderer.bind(this);
    current = (): LibraryRenderer | undefined => this.renderer;
  })();
  private displayText = "Manushelf";

  constructor(
    leaf: WorkspaceLeaf,
    private readonly getSettings: () => ManushelfSettings,
    private readonly actions: { editLibrary: (file: TFile) => Promise<void> },
  ) {
    super(leaf);
  }

  override getViewType(): string {
    return LIBRARY_FILE_VIEW;
  }

  override getDisplayText(): string {
    return this.displayText;
  }

  override getIcon(): string {
    return "library-big";
  }

  override async onOpen(): Promise<void> {
    this.contentEl.addClass("tactile-library-view-content");
    registerCatalogEvents(this, this.app, this.support.current);
    this.addAction("settings-2", "编辑书库", () => {
      if (this.file) void this.actions.editLibrary(this.file);
    });
    this.registerEvent(this.app.vault.on("modify", (file) => {
      if (file instanceof TFile && file === this.file) void this.onLoadFile(file);
    }));
  }

  override async onLoadFile(file: TFile): Promise<void> {
    const renderer = this.support.create(this.app, this.leaf, this.contentEl, this.getSettings);
    const raw = await this.app.vault.cachedRead(file);
    const parsed = parseLibraryConfig(raw, file.path);
    if (!parsed.ok) {
      renderer.showFatal("书库配置无效", parsed.issues.map((issue) => issue.message));
      return;
    }
    this.displayText = parsed.value.title ?? file.parent?.name ?? file.basename;
    const basePath = file.parent?.path ?? "/";
    const rootPath = resolveLibraryRoot(basePath, parsed.value.root);
    await renderer.setLibrary(rootPath, file.path, parsed.value);
  }

  override async onUnloadFile(_file: TFile): Promise<void> {
    this.support.dispose();
  }

  override async onClose(): Promise<void> {
    this.support.dispose();
  }

  refreshSettings(): void {
    this.support.current()?.refreshSettings();
  }
}

interface FolderViewState extends Record<string, unknown> {
  rootPath?: string;
}

export class LibraryFolderView extends ItemView {
  private readonly support = new (class extends LibraryViewSupport {
    create = this.createRenderer.bind(this);
    dispose = this.disposeRenderer.bind(this);
    current = (): LibraryRenderer | undefined => this.renderer;
  })();
  private rootPath = "/";

  constructor(
    leaf: WorkspaceLeaf,
    private readonly getSettings: () => ManushelfSettings,
    private readonly actions: { saveLibrary: (rootPath: string) => void },
  ) {
    super(leaf);
  }

  override getViewType(): string {
    return LIBRARY_FOLDER_VIEW;
  }

  override getDisplayText(): string {
    const segments = this.rootPath.split("/").filter(Boolean);
    return segments.at(-1) ?? "Manushelf";
  }

  override getIcon(): string {
    return "library-big";
  }

  override getState(): FolderViewState {
    return { rootPath: this.rootPath };
  }

  override async setState(state: FolderViewState, _result: ViewStateResult): Promise<void> {
    if (typeof state.rootPath === "string" && state.rootPath !== "") {
      this.rootPath = normalizePath(state.rootPath);
    }
    if (this.contentEl.isConnected) await this.start();
  }

  override async onOpen(): Promise<void> {
    this.contentEl.addClass("tactile-library-view-content");
    registerCatalogEvents(this, this.app, this.support.current);
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      if (!(file instanceof TFolder)) return;
      if (this.rootPath === oldPath) this.rootPath = file.path;
      else if (this.rootPath.startsWith(`${oldPath}/`)) {
        this.rootPath = `${file.path}${this.rootPath.slice(oldPath.length)}`;
      } else return;
      void this.start();
    }));
    this.addAction("save", "保存为书库", () => this.actions.saveLibrary(this.rootPath));
    await this.start();
  }

  private async start(): Promise<void> {
    const renderer = this.support.create(this.app, this.leaf, this.contentEl, this.getSettings);
    await renderer.setLibrary(this.rootPath, this.rootPath, defaultConfig());
  }

  override async onClose(): Promise<void> {
    this.support.dispose();
  }

  refreshSettings(): void {
    this.support.current()?.refreshSettings();
  }
}
