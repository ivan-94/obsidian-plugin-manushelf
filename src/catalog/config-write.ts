import type { LibraryConfig } from "./library-config";
import { isUnsafeRelativePath } from "./path-policy";

export type ConfigWriteResult =
  | { ok: true; content: string | undefined }
  | { ok: false; message: string };

export interface BookMetadataOverrides {
  title?: string;
  description?: string;
  cover?: string;
  entry?: string;
}

export function serializeLibraryConfig(config: LibraryConfig): string {
  return `${JSON.stringify(config, null, 2)}\n`;
}

export function updateBookMetadataContent(
  existingContent: string | undefined,
  overrides: BookMetadataOverrides,
  bookRoot: string,
): ConfigWriteResult {
  if (overrides.title !== undefined && (
    overrides.title.trim() !== overrides.title || overrides.title === "" || overrides.title.length > 300
  )) {
    return { ok: false, message: "Title must contain 1–300 characters without outer whitespace." };
  }
  if (overrides.description !== undefined && (
    overrides.description.trim() !== overrides.description || overrides.description === "" || overrides.description.length > 4000
  )) {
    return { ok: false, message: "Description must contain 1–4000 characters without outer whitespace." };
  }
  if (overrides.cover !== undefined && (
    overrides.cover.trim() !== overrides.cover ||
    isUnsafeRelativePath(overrides.cover) ||
    !/\.(?:png|jpe?g|webp|gif|avif)$/i.test(overrides.cover)
  )) {
    return { ok: false, message: `Cover must be an image path inside ${bookRoot}.` };
  }
  if (overrides.entry !== undefined && (
    overrides.entry.trim() !== overrides.entry ||
    isUnsafeRelativePath(overrides.entry) ||
    !overrides.entry.toLowerCase().endsWith(".md")
  )) {
    return { ok: false, message: `Entry must be a Markdown path inside ${bookRoot}.` };
  }

  if (existingContent === undefined && Object.values(overrides).every((value) => value === undefined)) {
    return { ok: true, content: undefined };
  }

  let value: Record<string, unknown> = { schemaVersion: 1 };
  if (existingContent !== undefined) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(existingContent);
    } catch (error) {
      return {
        ok: false,
        message: error instanceof Error ? error.message : "The existing manifest is not valid JSON.",
      };
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, message: "The existing manifest must be a JSON object." };
    }
    value = { ...(parsed as Record<string, unknown>) };
    if (value.schemaVersion !== 1) {
      return { ok: false, message: "Only book manifest schemaVersion 1 can be edited." };
    }
  }

  for (const key of ["title", "description", "cover", "entry"] as const) {
    const next = overrides[key];
    if (next === undefined) delete value[key];
    else value[key] = next;
  }
  return { ok: true, content: `${JSON.stringify(value, null, 2)}\n` };
}

export function updateBookEntryContent(
  existingContent: string | undefined,
  entry: string,
  bookRoot: string,
): ConfigWriteResult {
  if (
    entry.trim() !== entry ||
    entry === "" ||
    !entry.toLowerCase().endsWith(".md") ||
    isUnsafeRelativePath(entry)
  ) {
    return { ok: false, message: `Entry must be a Markdown path inside ${bookRoot}.` };
  }
  if (existingContent === undefined && entry === "index.md") {
    return { ok: true, content: undefined };
  }
  if (existingContent === undefined) {
    return {
      ok: true,
      content: `${JSON.stringify({ schemaVersion: 1, entry }, null, 2)}\n`,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(existingContent);
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "The existing manifest is not valid JSON.",
    };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, message: "The existing manifest must be a JSON object." };
  }
  const value = { ...(parsed as Record<string, unknown>) };
  if (value.schemaVersion !== 1) {
    return { ok: false, message: "Only book manifest schemaVersion 1 can be edited." };
  }
  if (entry === "index.md") delete value.entry;
  else value.entry = entry;
  return { ok: true, content: `${JSON.stringify(value, null, 2)}\n` };
}
