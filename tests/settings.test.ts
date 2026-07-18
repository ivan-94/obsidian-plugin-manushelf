import { describe, expect, it } from "vitest";

import { DEFAULT_SETTINGS, normalizeSettings } from "../src/settings-model";

describe("normalizeSettings", () => {
  it("migrates existing motion-only settings and rejects invalid enum values", () => {
    expect(normalizeSettings({ motion: "full", theme: "neon", quality: "impossible" })).toEqual({
      ...DEFAULT_SETTINGS,
      motion: "full",
    });
  });
});
