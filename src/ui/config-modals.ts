import {
  Modal,
  Notice,
  Setting,
  TFile,
  TFolder,
  Vault,
  type App,
} from "obsidian";

import type { LibraryConfig } from "../catalog/library-config";

export interface CreateLibraryRequest {
  rootPath: string;
  config: LibraryConfig;
}

function folderLabel(folder: TFolder): string {
  return folder.path === "/" || folder.path === "" ? "Vault 根目录" : folder.path;
}

function defaultTitle(folder: TFolder): string {
  return folder.path === "/" || folder.path === "" ? "书库" : folder.name;
}

export class CreateLibraryModal extends Modal {
  private rootPath: string;
  private title: string;
  private rowsPerPage = 3;
  private sortBy: LibraryConfig["sort"]["by"] = "order";

  constructor(
    app: App,
    initialFolder: TFolder,
    private readonly onSubmit: (request: CreateLibraryRequest) => Promise<void>,
  ) {
    super(app);
    this.rootPath = initialFolder.path || "/";
    this.title = defaultTitle(initialFolder);
  }

  override onOpen(): void {
    this.titleEl.setText("创建书库");
    this.contentEl.addClass("manushelf-config-modal");
    const folders = this.app.vault.getAllFolders(true)
      .sort((left, right) => left.path.localeCompare(right.path));

    let titleInput: { setValue(value: string): unknown } | undefined;
    new Setting(this.contentEl)
      .setName("书库目录")
      .setDesc("该目录的直接子目录会显示为图书。")
      .addDropdown((dropdown) => {
        folders.forEach((folder) => dropdown.addOption(folder.path || "/", folderLabel(folder)));
        dropdown.setValue(this.rootPath).onChange((value) => {
          const previousFolder = folders.find((folder) => (folder.path || "/") === this.rootPath);
          const nextFolder = folders.find((folder) => (folder.path || "/") === value);
          this.rootPath = value;
          if (nextFolder && (!previousFolder || this.title === defaultTitle(previousFolder))) {
            this.title = defaultTitle(nextFolder);
            titleInput?.setValue(this.title);
          }
        });
      });

    new Setting(this.contentEl)
      .setName("名称")
      .addText((text) => {
        titleInput = text;
        text.setValue(this.title).onChange((value) => { this.title = value; });
      });

    new Setting(this.contentEl)
      .setName("排序")
      .addDropdown((dropdown) => dropdown
        .addOptions({ order: "配置顺序", title: "书名", updatedAt: "更新时间" })
        .setValue(this.sortBy)
        .onChange((value) => { this.sortBy = value as LibraryConfig["sort"]["by"]; }));

    new Setting(this.contentEl)
      .setName("每页书架层数")
      .addDropdown((dropdown) => dropdown
        .addOptions({ "1": "1 层", "2": "2 层", "3": "3 层" })
        .setValue(String(this.rowsPerPage))
        .onChange((value) => { this.rowsPerPage = Number(value); }));

    new Setting(this.contentEl)
      .addButton((button) => button
        .setButtonText("取消")
        .onClick(() => this.close()))
      .addButton((button) => button
        .setButtonText("创建并打开")
        .setCta()
        .onClick(async () => {
          if (this.title.trim() === "") {
            new Notice("请输入书库名称。");
            return;
          }
          try {
            await this.onSubmit({
              rootPath: this.rootPath,
              config: {
                schemaVersion: 1,
                title: this.title.trim(),
                root: ".",
                includeUnmanagedBooks: true,
                sort: { by: this.sortBy, direction: "asc" },
                rowsPerPage: this.rowsPerPage,
              },
            });
            this.close();
          } catch (error) {
            new Notice(error instanceof Error ? error.message : String(error));
          }
        }));
  }

  override onClose(): void {
    this.contentEl.empty();
  }
}

export class EditLibraryModal extends Modal {
  private value: LibraryConfig;

  constructor(
    app: App,
    config: LibraryConfig,
    private readonly onSubmit: (config: LibraryConfig) => Promise<void>,
  ) {
    super(app);
    this.value = { ...config, sort: { ...config.sort } };
  }

  override onOpen(): void {
    this.titleEl.setText("编辑书库");
    this.contentEl.addClass("manushelf-config-modal");
    new Setting(this.contentEl).setName("名称").addText((text) => text
      .setValue(this.value.title ?? "")
      .onChange((value) => { this.value.title = value.trim() || undefined; }));
    new Setting(this.contentEl)
      .setName("相对根目录")
      .setDesc("相对于 .library 文件所在目录；通常保持为 .。")
      .addText((text) => text.setValue(this.value.root).onChange((value) => { this.value.root = value; }));
    new Setting(this.contentEl).setName("包含未配置图书").addToggle((toggle) => toggle
      .setValue(this.value.includeUnmanagedBooks)
      .onChange((value) => { this.value.includeUnmanagedBooks = value; }));
    new Setting(this.contentEl).setName("排序").addDropdown((dropdown) => dropdown
      .addOptions({ order: "配置顺序", title: "书名", updatedAt: "更新时间" })
      .setValue(this.value.sort.by)
      .onChange((value) => { this.value.sort.by = value as LibraryConfig["sort"]["by"]; }));
    new Setting(this.contentEl).setName("排序方向").addDropdown((dropdown) => dropdown
      .addOptions({ asc: "升序", desc: "降序" })
      .setValue(this.value.sort.direction)
      .onChange((value) => { this.value.sort.direction = value as "asc" | "desc"; }));
    new Setting(this.contentEl).setName("每页书架层数").addDropdown((dropdown) => dropdown
      .addOptions({ "1": "1 层", "2": "2 层", "3": "3 层" })
      .setValue(String(this.value.rowsPerPage))
      .onChange((value) => { this.value.rowsPerPage = Number(value); }));
    new Setting(this.contentEl)
      .addButton((button) => button.setButtonText("取消").onClick(() => this.close()))
      .addButton((button) => button.setButtonText("保存").setCta().onClick(async () => {
        try {
          await this.onSubmit(this.value);
          this.close();
        } catch (error) {
          new Notice(error instanceof Error ? error.message : String(error));
        }
      }));
  }

  override onClose(): void {
    this.contentEl.empty();
  }
}

function markdownEntries(folder: TFolder): string[] {
  const entries: string[] = [];
  Vault.recurseChildren(folder, (file) => {
    if (!(file instanceof TFile) || file.extension.toLowerCase() !== "md") return;
    const prefix = folder.path === "/" || folder.path === "" ? "" : `${folder.path}/`;
    if (file.path.startsWith(prefix)) entries.push(file.path.slice(prefix.length));
  });
  return entries.sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
}

export class BookEntryModal extends Modal {
  private entry: string;

  constructor(
    app: App,
    private readonly folder: TFolder,
    currentEntry: string,
    private readonly onSubmit: (entry: string) => Promise<void>,
  ) {
    super(app);
    this.entry = currentEntry;
  }

  override onOpen(): void {
    this.titleEl.setText(`设置图书入口：${this.folder.name}`);
    this.contentEl.addClass("manushelf-config-modal");
    const availableEntries = markdownEntries(this.folder);
    const entries = [...availableEntries];
    if (!entries.includes(this.entry)) entries.unshift(this.entry);
    new Setting(this.contentEl)
      .setName("入口页面")
      .setDesc("默认是 index.md；点击图书后会打开这里选择的 Markdown 文件。")
      .addDropdown((dropdown) => {
        entries.forEach((entry) => dropdown.addOption(entry, entry));
        dropdown.setValue(this.entry).onChange((value) => { this.entry = value; });
      });
    if (availableEntries.length === 0) {
      this.contentEl.createEl("p", { text: "这个目录中还没有 Markdown 文件。" });
    }
    new Setting(this.contentEl)
      .addButton((button) => button.setButtonText("取消").onClick(() => this.close()))
      .addButton((button) => button
        .setButtonText("保存")
        .setCta()
        .setDisabled(availableEntries.length === 0)
        .onClick(async () => {
          try {
            await this.onSubmit(this.entry);
            this.close();
          } catch (error) {
            new Notice(error instanceof Error ? error.message : String(error));
          }
        }));
  }

  override onClose(): void {
    this.contentEl.empty();
  }
}
