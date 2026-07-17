export type MotionSetting = "system" | "reduced" | "full";
export type ResolvedMotionMode = "reduced" | "full";

export function resolveMotionMode(
  setting: MotionSetting,
  systemPrefersReducedMotion: boolean,
): ResolvedMotionMode {
  if (systemPrefersReducedMotion || setting === "reduced") return "reduced";
  return "full";
}
