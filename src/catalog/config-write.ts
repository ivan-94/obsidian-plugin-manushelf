import type { LibraryConfig } from "./library-config";
import { isUnsafeRelativePath } from "./path-policy";

export type ConfigWriteResult =
  | { ok: true; content: string | undefined }
  | { ok: false; message: string };

export function serializeLibraryConfig(config: LibraryConfig): string {
  return `${JSON.stringify(config, null, 2)}\n`;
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
