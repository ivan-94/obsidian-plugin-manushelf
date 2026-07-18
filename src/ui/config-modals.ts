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
import type { BookMetadataValues } from "./book-metadata-model";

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
    this.modalEl.addClass("manushelf-config-modal-shell");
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

    const actions = new Setting(this.contentEl)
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
    actions.settingEl.addClass("manushelf-config-modal__actions");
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
    this.modalEl.addClass("manushelf-config-modal-shell");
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
    const actions = new Setting(this.contentEl)
      .addButton((button) => button.setButtonText("取消").onClick(() => this.close()))
      .addButton((button) => button.setButtonText("保存").setCta().onClick(async () => {
        try {
          await this.onSubmit(this.value);
          this.close();
        } catch (error) {
          new Notice(error instanceof Error ? error.message : String(error));
        }
      }));
    actions.settingEl.addClass("manushelf-config-modal__actions");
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

function imageEntries(folder: TFolder): string[] {
  const entries: string[] = [];
  Vault.recurseChildren(folder, (file) => {
    if (!(file instanceof TFile) || !/^(?:png|jpe?g|webp|gif|avif)$/i.test(file.extension)) return;
    const prefix = folder.path === "/" || folder.path === "" ? "" : `${folder.path}/`;
    if (file.path.startsWith(prefix)) entries.push(file.path.slice(prefix.length));
  });
  return entries.sort((left, right) => left.localeCompare(right, undefined, { numeric: true }));
}

export interface BookMetadataModalInput {
  values: BookMetadataValues;
  automatic: BookMetadataValues;
}

export class BookMetadataModal extends Modal {
  private readonly values: BookMetadataValues;

  constructor(
    app: App,
    private readonly folder: TFolder,
    private readonly input: BookMetadataModalInput,
    private readonly onSubmit: (values: BookMetadataValues) => Promise<void>,
  ) {
    super(app);
    this.values = { ...input.values };
  }

  override onOpen(): void {
    this.titleEl.setText(`编辑图书信息：${this.folder.name}`);
    this.modalEl.addClass("manushelf-config-modal-shell");
    this.contentEl.addClass("manushelf-config-modal");
    const availableEntries = markdownEntries(this.folder);
    const availableImages = imageEntries(this.folder);
    const entries = [...availableEntries];
    if (this.values.entry && !entries.includes(this.values.entry)) entries.unshift(this.values.entry);
    const images = [...availableImages];
    if (this.values.cover && !images.includes(this.values.cover)) images.unshift(this.values.cover);

    let titleInput: { setValue(value: string): unknown } | undefined;
    const titleSetting = new Setting(this.contentEl)
      .setName("书名")
      .setDesc(`自动发现：${this.input.automatic.title}`)
      .addText((text) => {
        titleInput = text;
        text.setValue(this.values.title).onChange((value) => { this.values.title = value; });
      });
    titleSetting.addExtraButton((button) => button
      .setIcon("rotate-ccw")
      .setTooltip("恢复自动发现")
      .onClick(() => {
        this.values.title = this.input.automatic.title;
        titleInput?.setValue(this.values.title);
      }));

    let descriptionInput: { setValue(value: string): unknown } | undefined;
    const descriptionSetting = new Setting(this.contentEl)
      .setName("描述")
      .setDesc("默认取入口页面的第一个正文段落；修改后会成为显式描述。")
      .addTextArea((text) => {
        descriptionInput = text;
        text.setValue(this.values.description).onChange((value) => { this.values.description = value; });
      });
    descriptionSetting.addExtraButton((button) => button
      .setIcon("rotate-ccw")
      .setTooltip("恢复自动发现")
      .onClick(() => {
        this.values.description = this.input.automatic.description;
        descriptionInput?.setValue(this.values.description);
      }));

    let coverDropdown: { setValue(value: string): unknown } | undefined;
    const coverSetting = new Setting(this.contentEl)
      .setName("封面")
      .setDesc(this.input.automatic.cover
        ? `自动发现：${this.input.automatic.cover}`
        : "未自动发现 cover.<图片格式>；可选择书目录中的图片。")
      .addDropdown((dropdown) => {
        coverDropdown = dropdown;
        dropdown.addOption("", "不使用封面图片");
        images.forEach((image) => dropdown.addOption(image, image));
        dropdown.setValue(this.values.cover ?? "").onChange((value) => {
          this.values.cover = value || undefined;
        });
      });
    coverSetting.addExtraButton((button) => button
      .setIcon("rotate-ccw")
      .setTooltip("恢复自动发现")
      .onClick(() => {
        this.values.cover = this.input.automatic.cover;
        coverDropdown?.setValue(this.values.cover ?? "");
      }));

    let entryDropdown: { setValue(value: string): unknown } | undefined;
    const entrySetting = new Setting(this.contentEl)
      .setName("入口页面")
      .setDesc(this.input.automatic.entry
        ? `自动发现：${this.input.automatic.entry}`
        : "未发现 Markdown 文件。")
      .addDropdown((dropdown) => {
        entryDropdown = dropdown;
        entries.forEach((entry) => dropdown.addOption(entry, entry));
        dropdown.setValue(this.values.entry ?? "").onChange((value) => { this.values.entry = value; });
      });
    entrySetting.addExtraButton((button) => button
      .setIcon("rotate-ccw")
      .setTooltip("恢复自动发现")
      .onClick(() => {
        this.values.entry = this.input.automatic.entry;
        entryDropdown?.setValue(this.values.entry ?? "");
      }));

    if (availableEntries.length === 0) {
      this.contentEl.createEl("p", { text: "这个目录中还没有 Markdown 文件。" });
    }
    const actions = new Setting(this.contentEl)
      .addButton((button) => button.setButtonText("取消").onClick(() => this.close()))
      .addButton((button) => button
        .setButtonText("保存")
        .setCta()
        .setDisabled(availableEntries.length === 0)
        .onClick(async () => {
          try {
            await this.onSubmit({ ...this.values });
            this.close();
          } catch (error) {
            new Notice(error instanceof Error ? error.message : String(error));
          }
        }));
    actions.settingEl.addClass("manushelf-config-modal__actions");
  }

  override onClose(): void {
    this.contentEl.empty();
  }
}
