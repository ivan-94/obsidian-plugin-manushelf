import { type App, PluginSettingTab, Setting } from "obsidian";

import type ManushelfPlugin from "./main";
import type {
  ManushelfSettings,
  MotionSetting,
  OpenBehavior,
  RendererSetting,
  RenderingQuality,
  ThemeSetting,
} from "./settings-model";

export class ManushelfSettingTab extends PluginSettingTab {
  constructor(app: App, private readonly plugin: ManushelfPlugin) {
    super(app, plugin);
  }

  override display(): void {
    this.containerEl.empty();

    new Setting(this.containerEl).setName("外观").setHeading();
    new Setting(this.containerEl)
      .setName("颜色主题")
      .setDesc("默认跟随操作系统；也可以跟随 Obsidian 当前主题。")
      .addDropdown((dropdown) => dropdown
        .addOptions({
          system: "跟随系统",
          obsidian: "跟随 Obsidian",
          light: "浅色",
          dark: "深色",
        })
        .setValue(this.plugin.settings.theme)
        .onChange((value) => this.savePatch({ theme: value as ThemeSetting })));

    new Setting(this.containerEl)
      .setName("渲染质量")
      .setDesc("自动模式会根据屏幕和设备能力选择像素密度与阴影质量。")
      .addDropdown((dropdown) => dropdown
        .addOptions({ auto: "自动", battery: "省电", balanced: "均衡", high: "高质量" })
        .setValue(this.plugin.settings.quality)
        .onChange((value) => this.savePatch({ quality: value as RenderingQuality })));

    new Setting(this.containerEl)
      .setName("书架渲染器")
      .setDesc("WebGL 不可用时会自动回退到可访问的封面列表。")
      .addDropdown((dropdown) => dropdown
        .addOptions({ auto: "自动 3D", list: "封面列表" })
        .setValue(this.plugin.settings.renderer)
        .onChange((value) => this.savePatch({ renderer: value as RendererSetting })));

    new Setting(this.containerEl).setName("交互").setHeading();
    new Setting(this.containerEl)
      .setName("开书动效")
      .setDesc("系统的减少动态效果偏好始终优先。")
      .addDropdown((dropdown) => dropdown
        .addOptions({ system: "跟随系统", reduced: "减少", full: "完整" })
        .setValue(this.plugin.settings.motion)
        .onChange((value) => this.savePatch({ motion: value as MotionSetting })));

    new Setting(this.containerEl)
      .setName("打开正文")
      .setDesc("按住 Cmd/Ctrl 点击始终会在新标签中打开。")
      .addDropdown((dropdown) => dropdown
        .addOptions({ current: "当前标签", new: "新标签" })
        .setValue(this.plugin.settings.openBehavior)
        .onChange((value) => this.savePatch({ openBehavior: value as OpenBehavior })));

    new Setting(this.containerEl).setName("维护").setHeading();
    new Setting(this.containerEl)
      .setName("恢复默认设置")
      .setDesc("不会改动任何书库或图书文件。")
      .addButton((button) => button
        .setButtonText("恢复")
        .setWarning()
        .onClick(async () => {
          await this.plugin.resetSettings();
          this.display();
        }));
  }

  private async savePatch(patch: Partial<ManushelfSettings>): Promise<void> {
    await this.plugin.updateSettings(patch);
  }
}
