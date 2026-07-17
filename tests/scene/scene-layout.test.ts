import { describe, expect, it } from "vitest";

import { layoutBooks, resolveSceneProfile } from "../../src/scene/scene-layout";

describe("scene layout", () => {
  it("uses physical responsive profiles at the agreed leaf widths", () => {
    expect(resolveSceneProfile(390)).toMatchObject({ profile: "mobile-narrow", columns: 2, shelfWidth: 4 });
    expect(resolveSceneProfile(600)).toMatchObject({ profile: "mobile-wide", columns: 3 });
    expect(resolveSceneProfile(768)).toMatchObject({ profile: "tablet", columns: 4 });
    expect(resolveSceneProfile(1440)).toMatchObject({ profile: "desktop", columns: 6, shelfWidth: 10 });
  });

  it("centers sparse rows and moves five books across three shelves on narrow screens", () => {
    const mobile = layoutBooks(5, 2, 4);
    expect(mobile.map((item) => item.row)).toEqual([0, 0, 1, 1, 2]);
    expect(mobile[4]?.x).toBeCloseTo(0, 1);

    const desktop = layoutBooks(5, 6, 10);
    expect(desktop.every((item) => item.row === 0)).toBe(true);
    expect(Math.abs((desktop[0]?.x ?? 0) + (desktop[4]?.x ?? 0))).toBeLessThan(0.2);
  });
});
