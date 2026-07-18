import type { BookMetadataOverrides } from "../catalog/config-write";

export interface BookMetadataValues {
  title: string;
  description: string;
  cover?: string;
  entry?: string;
}

function normalized(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function createBookMetadataOverrides(
  values: BookMetadataValues,
  automatic: BookMetadataValues,
): BookMetadataOverrides {
  const overrides: BookMetadataOverrides = {};
  for (const key of ["title", "description", "cover", "entry"] as const) {
    const value = normalized(values[key]);
    const discovered = normalized(automatic[key]);
    if (value !== undefined && value !== discovered) overrides[key] = value;
  }
  return overrides;
}
