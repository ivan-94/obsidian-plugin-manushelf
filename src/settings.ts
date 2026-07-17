import { type App, PluginSettingTab, Setting } from "obsidian";

import type TactileLibraryPlugin from "./main";
import type { MotionSetting } from "./motion/motion-policy";

export interface TactileLibrarySettings {
  motion: MotionSetting;
}

export const DEFAULT_SETTINGS: TactileLibrarySettings = {
  motion: "system",
};

export class TactileLibrarySettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: TactileLibraryPlugin) {
    super(app, plugin);
  }

  override display(): void {
    this.containerEl.empty();
    new Setting(this.containerEl)
      .setName("Book opening motion")
      .setDesc("System reduced-motion preferences always take priority.")
      .addDropdown((dropdown) =>
        dropdown
          .addOptions({ system: "Follow system", reduced: "Reduced", full: "Full" })
          .setValue(this.plugin.settings.motion)
          .onChange(async (value) => {
            this.plugin.settings.motion = value as MotionSetting;
            await this.plugin.saveSettings();
          }),
      );
  }
}
