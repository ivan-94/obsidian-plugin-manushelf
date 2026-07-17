import { normalizePath, Plugin, TFolder, type WorkspaceLeaf } from "obsidian";

import { DEFAULT_SETTINGS, TactileLibrarySettingTab, type TactileLibrarySettings } from "./settings";
import {
  LIBRARY_FILE_VIEW,
  LIBRARY_FOLDER_VIEW,
  LibraryFileView,
  LibraryFolderView,
} from "./views/library-views";

export default class TactileLibraryPlugin extends Plugin {
  override settings: TactileLibrarySettings = DEFAULT_SETTINGS;

  override async onload(): Promise<void> {
    await this.loadSettings();

    this.registerView(
      LIBRARY_FILE_VIEW,
      (leaf) => new LibraryFileView(leaf, () => this.settings.motion),
    );
    this.registerExtensions(["library"], LIBRARY_FILE_VIEW);
    this.registerView(
      LIBRARY_FOLDER_VIEW,
      (leaf) => new LibraryFolderView(leaf, () => this.settings.motion),
    );

    this.registerEvent(
      this.app.workspace.on("file-menu", (menu, file) => {
        if (!(file instanceof TFolder)) return;
        menu.addItem((item) =>
          item
            .setTitle("作为书库打开")
            .setIcon("library-big")
            .onClick(() => this.openFolderLibrary(file.path)),
        );
      }),
    );

    this.addCommand({
      id: "open-current-folder-as-library",
      name: "Open current folder as library",
      callback: () => {
        const activeFile = this.app.workspace.getActiveFile();
        const path = activeFile?.parent?.path ?? "/";
        void this.openFolderLibrary(path);
      },
    });

    this.addSettingTab(new TactileLibrarySettingTab(this.app, this));
  }

  override onunload(): void {
    this.app.workspace.detachLeavesOfType(LIBRARY_FILE_VIEW);
    this.app.workspace.detachLeavesOfType(LIBRARY_FOLDER_VIEW);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private async loadSettings(): Promise<void> {
    const saved = (await this.loadData()) as Partial<TactileLibrarySettings> | null;
    this.settings = { ...DEFAULT_SETTINGS, ...saved };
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
