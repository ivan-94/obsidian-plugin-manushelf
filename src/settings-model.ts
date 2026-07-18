import type { MotionSetting } from "./motion/motion-policy";
export type { MotionSetting } from "./motion/motion-policy";

export type ThemeSetting = "system" | "obsidian" | "light" | "dark";
export type RenderingQuality = "auto" | "battery" | "balanced" | "high";
export type RendererSetting = "auto" | "list";
export type OpenBehavior = "current" | "new";

export interface ManushelfSettings {
  settingsVersion: 1;
  theme: ThemeSetting;
  motion: MotionSetting;
  quality: RenderingQuality;
  renderer: RendererSetting;
  openBehavior: OpenBehavior;
}

export const DEFAULT_SETTINGS: ManushelfSettings = {
  settingsVersion: 1,
  theme: "system",
  motion: "system",
  quality: "auto",
  renderer: "auto",
  openBehavior: "current",
};

function enumValue<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return typeof value === "string" && allowed.includes(value as T) ? value as T : fallback;
}

export function normalizeSettings(value: unknown): ManushelfSettings {
  const input = value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
  return {
    settingsVersion: 1,
    theme: enumValue(input.theme, ["system", "obsidian", "light", "dark"], DEFAULT_SETTINGS.theme),
    motion: enumValue(input.motion, ["system", "reduced", "full"], DEFAULT_SETTINGS.motion),
    quality: enumValue(input.quality, ["auto", "battery", "balanced", "high"], DEFAULT_SETTINGS.quality),
    renderer: enumValue(input.renderer, ["auto", "list"], DEFAULT_SETTINGS.renderer),
    openBehavior: enumValue(input.openBehavior, ["current", "new"], DEFAULT_SETTINGS.openBehavior),
  };
}
