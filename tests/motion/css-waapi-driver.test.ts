// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";

import { CssWaapiDriver } from "../../src/motion/css-waapi-driver";

describe("CssWaapiDriver", () => {
  const animate = vi.fn(() => ({
    finished: Promise.resolve(),
    cancel: vi.fn(),
  })) as unknown as typeof Element.prototype.animate;

  beforeEach(() => {
    vi.clearAllMocks();
    Element.prototype.animate = animate;
  });

  it("animates a visual clone and disposes the overlay", async () => {
    const container = document.createElement("div");
    const button = document.createElement("button");
    button.innerHTML = '<span class="tactile-book-visual"><span class="tactile-book-front"></span></span>';
    container.append(button);
    document.body.append(container);
    vi.spyOn(container, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 800,
      height: 600,
      right: 800,
      bottom: 600,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    vi.spyOn(button, "getBoundingClientRect").mockReturnValue({
      left: 100,
      top: 120,
      width: 240,
      height: 210,
      right: 340,
      bottom: 330,
      x: 100,
      y: 120,
      toJSON: () => ({}),
    });
    const visual = button.querySelector<HTMLElement>(".tactile-book-visual")!;
    vi.spyOn(visual, "getBoundingClientRect").mockReturnValue({
      left: 160,
      top: 140,
      width: 120,
      height: 180,
      right: 280,
      bottom: 320,
      x: 160,
      y: 140,
      toJSON: () => ({}),
    });

    const driver = new CssWaapiDriver(container, "full");
    await expect(driver.openBook({ sourceElement: button })).resolves.toBe("completed");
    const overlay = container.querySelector<HTMLElement>(".tactile-book-overlay");
    expect(overlay).not.toBeNull();
    expect(overlay?.style.width).toBe("120px");
    expect(overlay?.style.height).toBe("180px");
    expect(animate).toHaveBeenCalledTimes(2);

    driver.dispose();
    expect(container.querySelector(".tactile-book-overlay")).toBeNull();
  });
});
