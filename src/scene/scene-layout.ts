export type SceneProfile = "mobile-narrow" | "mobile-wide" | "tablet" | "desktop";

export interface SceneProfileConfig {
  profile: SceneProfile;
  columns: number;
  shelfWidth: number;
  dprCap: number;
  shadowMapSize: number;
}

export function resolveSceneProfile(width: number): SceneProfileConfig {
  if (width < 480) {
    return { profile: "mobile-narrow", columns: 2, shelfWidth: 4.0, dprCap: 1.25, shadowMapSize: 1024 };
  }
  if (width < 720) {
    return { profile: "mobile-wide", columns: 3, shelfWidth: 5.65, dprCap: 1.35, shadowMapSize: 1024 };
  }
  if (width < 1024) {
    return { profile: "tablet", columns: 4, shelfWidth: 7.45, dprCap: 1.5, shadowMapSize: 1536 };
  }
  return { profile: "desktop", columns: 6, shelfWidth: 10.0, dprCap: 1.75, shadowMapSize: 2048 };
}

export interface BookLayoutItem {
  index: number;
  row: number;
  column: number;
  x: number;
  y: number;
  z: number;
}

const SHELF_BASES = [5.13, 2.76, 0.39] as const;

export function layoutBooks(count: number, columns: number, shelfWidth: number): BookLayoutItem[] {
  const rows = Math.min(3, Math.ceil(count / columns));
  const result: BookLayoutItem[] = [];
  const interiorWidth = shelfWidth - 0.86;
  const step = Math.min(1.48, interiorWidth / Math.max(1, columns));

  for (let row = 0; row < rows; row += 1) {
    const start = row * columns;
    const rowCount = Math.min(columns, count - start);
    const rowWidth = Math.max(0, (rowCount - 1) * step);
    for (let column = 0; column < rowCount; column += 1) {
      result.push({
        index: start + column,
        row,
        column,
        x: -rowWidth / 2 + column * step + ([-0.06, 0.025, -0.018, 0.052, -0.028, 0.04][start + column] ?? 0),
        y: SHELF_BASES[row] ?? SHELF_BASES[2],
        z: 0.34,
      });
    }
  }
  return result;
}
