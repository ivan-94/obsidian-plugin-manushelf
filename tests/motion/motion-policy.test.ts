import { describe, expect, it } from "vitest";

import { resolveMotionMode } from "../../src/motion/motion-policy";

describe("resolveMotionMode", () => {
  it("keeps the operating system reduced-motion preference authoritative", () => {
    expect(resolveMotionMode("full", true)).toBe("reduced");
    expect(resolveMotionMode("system", false)).toBe("full");
    expect(resolveMotionMode("reduced", false)).toBe("reduced");
  });
});
