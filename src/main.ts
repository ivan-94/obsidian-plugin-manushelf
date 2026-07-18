import {
  Notice,
  normalizePath,
  Plugin,
  TFile,
  TFolder,
  type WorkspaceLeaf,
} from "obsidian";

import { discoverBook } from "./catalog/discovery";
import { serializeLibraryConfig, updateBookMetadataContent } from "./catalog/config-write";
import { parseLibraryConfig, type LibraryConfig } from "./catalog/library-config";
import { VaultCatalogSource } from "./platform/vault-catalog-source";
import { DEFAULT_SETTINGS, normalizeSettings, type ManushelfSettings } from "./settings-model";
import { ManushelfSettingTab } from "./settings";
import {
  BookMetadataModal,
  CreateLibraryModal,
  EditLibraryModal,
  type CreateLibraryRequest,
} from "./ui/config-modals";
import { createBookMetadataOverrides } from "./ui/book-metadata-model";
import {
  LIBRARY_FILE_VIEW,
  LIBRARY_FOLDER_VIEW,
  LibraryFileView,
  LibraryFolderView,
} from "./views/library-views";

class WriteConflictError extends Error {}

function joinVaultPath(parent: string, name: string): string {
  return normalizePath(parent === "/" || parent === "" ? name : `${parent}/${name}`);
}

export default class ManushelfPlugin extends Plugin {
  override settings: ManushelfSettings = DEFAULT_SETTINGS;

  override async onload(): Promise<void> {
    this.settings = normalizeSettings(await this.loadData());

    this.registerView(
      LIBRARY_FILE_VIEW,
      (leaf) => new LibraryFileView(leaf, () => this.settings, {
        editLibrary: (file) => this.openEditLibrary(file),
      }),
    );
    this.registerExtensions(["library"], LIBRARY_FILE_VIEW);
    this.registerView(
      LIBRARY_FOLDER_VIEW,
      (leaf) => new LibraryFolderView(leaf, () => this.settings, {
        saveLibrary: (rootPath) => this.openCreateLibrary(rootPath),
      }),
    );

    this.registerEvent(this.app.workspace.on("file-menu", (menu, file) => {
      if (file instanceof TFolder) {
        menu.addItem((item) => item
          .setTitle("作为书库打开")
          .setIcon("library-big")
          .onClick(() => this.openFolderLibrary(file.path || "/")));
        menu.addItem((item) => item
          .setTitle("在此创建书库")
          .setIcon("file-plus")
          .onClick(() => this.openCreateLibrary(file.path || "/")));
        menu.addItem((item) => item
          .setTitle("编辑图书信息")
          .setIcon("book-open")
          .onClick(() => this.openBookMetadata(file)));
        return;
      }
      if (file instanceof TFile && file.extension === "library") {
        menu.addItem((item) => item
          .setTitle("编辑书库")
          .setIcon("settings-2")
          .onClick(() => this.openEditLibrary(file)));
      }
    }));

    this.addCommand({
      id: "create-library",
      name: "创建书库",
      callback: () => this.openCreateLibrary(this.activeFolderPath()),
    });
    this.addCommand({
      id: "open-current-folder-as-library",
      name: "将当前目录作为书库打开",
      callback: () => { void this.openFolderLibrary(this.activeFolderPath()); },
    });
    this.addCommand({
      id: "edit-current-library",
      name: "编辑当前书库",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!(file instanceof TFile) || file.extension !== "library") return false;
        if (!checking) void this.openEditLibrary(file);
        return true;
      },
    });
    this.addCommand({
      id: "set-current-book-entry",
      name: "编辑当前图书信息",
      checkCallback: (checking) => {
        const folder = this.app.workspace.getActiveFile()?.parent;
        if (!folder) return false;
        if (!checking) void this.openBookMetadata(folder);
        return true;
      },
    });

    this.addSettingTab(new ManushelfSettingTab(this.app, this));
  }

  async updateSettings(patch: Partial<ManushelfSettings>): Promise<void> {
    this.settings = normalizeSettings({ ...this.settings, ...patch });
    await this.saveData(this.settings);
    this.refreshOpenLibraries();
  }

  async resetSettings(): Promise<void> {
    this.settings = DEFAULT_SETTINGS;
    await this.saveData(this.settings);
    this.refreshOpenLibraries();
  }

  private refreshOpenLibraries(): void {
    for (const type of [LIBRARY_FILE_VIEW, LIBRARY_FOLDER_VIEW]) {
      this.app.workspace.getLeavesOfType(type).forEach((leaf) => {
        const view = leaf.view;
        if (view instanceof LibraryFileView || view instanceof LibraryFolderView) {
          view.refreshSettings();
        }
      });
    }
  }

  private activeFolderPath(): string {
    return this.app.workspace.getActiveFile()?.parent?.path || "/";
  }

  private openCreateLibrary(initialPath: string): void {
    const initialFolder = initialPath === "/"
      ? this.app.vault.getRoot()
      : this.app.vault.getFolderByPath(initialPath) ?? this.app.vault.getRoot();
    new CreateLibraryModal(this.app, initialFolder, (request) => this.createLibrary(request)).open();
  }

  private async createLibrary(request: CreateLibraryRequest): Promise<void> {
    const markerPath = joinVaultPath(request.rootPath, "index.library");
    const existing = this.app.vault.getFileByPath(markerPath);
    if (existing) {
      new Notice("这个目录已经有 index.library，已直接打开。\n");
      await this.openLibraryFile(existing);
      return;
    }
    const file = await this.app.vault.create(markerPath, serializeLibraryConfig(request.config));
    await this.openLibraryFile(file);
    new Notice("书库已创建。");
  }

  private async openEditLibrary(file: TFile): Promise<void> {
    const expected = await this.app.vault.cachedRead(file);
    const parsed = parseLibraryConfig(expected, file.path);
    if (!parsed.ok) {
      new Notice(`无法编辑：${parsed.issues.map((issue) => issue.message).join("；")}`);
      return;
    }
    new EditLibraryModal(this.app, parsed.value, async (config) => {
      const serialized = serializeLibraryConfig(config);
      const validation = parseLibraryConfig(serialized, file.path);
      if (!validation.ok) {
        throw new Error(validation.issues.map((issue) => issue.message).join("；"));
      }
      await this.app.vault.process(file, (current) => {
        if (current !== expected) throw new WriteConflictError("书库文件已被其他程序修改，请重新打开编辑器。");
        return serialized;
      });
      new Notice("书库设置已保存。");
    }).open();
  }

  private async openBookMetadata(folder: TFolder): Promise<void> {
    const manifestPath = joinVaultPath(folder.path || "/", "manifest.json");
    const manifest = this.app.vault.getFileByPath(manifestPath);
    const expected = manifest ? await this.app.vault.cachedRead(manifest) : undefined;
    const book = await discoverBook(
      new VaultCatalogSource(this.app),
      { type: "folder", path: folder.path || "/", name: folder.name },
      true,
    );
    if (!book?.metadata) {
      const message = book?.issues.map((issue) => issue.message).join("；")
        || "这个目录中没有可作为入口的 Markdown 文件。";
      new Notice(`无法编辑图书信息：${message}`);
      return;
    }

    const automatic = book.metadata.automatic;
    const configured = book.metadata.configured;
    new BookMetadataModal(this.app, folder, {
      values: {
        title: book.title,
        description: book.description,
        cover: configured.cover ?? automatic.cover,
        entry: configured.entry ?? automatic.entry,
      },
      automatic,
    }, async (values) => {
      const entry = values.entry?.trim();
      const target = entry
        ? this.app.vault.getFileByPath(joinVaultPath(folder.path || "/", entry))
        : undefined;
      if (!(target instanceof TFile) || target.extension.toLowerCase() !== "md") {
        throw new Error(`入口文件不存在：${entry ?? "未选择"}`);
      }
      const cover = values.cover?.trim();
      if (cover) {
        const coverFile = this.app.vault.getFileByPath(joinVaultPath(folder.path || "/", cover));
        if (!(coverFile instanceof TFile) || !/^(?:png|jpe?g|webp|gif|avif)$/i.test(coverFile.extension)) {
          throw new Error(`封面文件不存在或格式不支持：${cover}`);
        }
      }
      const result = updateBookMetadataContent(
        expected,
        createBookMetadataOverrides({ ...values, entry, cover }, automatic),
        folder.path || "/",
      );
      if (!result.ok) {
        throw new Error(result.message);
      }
      if (result.content === undefined) {
        new Notice("图书继续使用自动发现，无需创建 manifest.json。");
        return;
      }
      if (manifest) {
        await this.app.vault.process(manifest, (current) => {
          if (current !== expected) throw new WriteConflictError("manifest.json 已被修改，请重新打开编辑器。");
          return result.content!;
        });
      } else {
        await this.app.vault.create(manifestPath, result.content);
      }
      new Notice("图书信息已保存。");
    }).open();
  }

  private async openLibraryFile(file: TFile): Promise<void> {
    const leaf = this.app.workspace.getLeaf("tab");
    await leaf.openFile(file);
    await this.app.workspace.revealLeaf(leaf);
  }

  private async openFolderLibrary(path: string): Promise<void> {
    const leaf: WorkspaceLeaf = this.app.workspace.getLeaf("tab");
    await leaf.setViewState({
      type: LIBRARY_FOLDER_VIEW,
      active: true,
      state: { rootPath: normalizePath(path) },
    });
    await this.app.workspace.revealLeaf(leaf);
  }
}
