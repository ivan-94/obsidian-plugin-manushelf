import { validateBookManifest as generatedValidateBookManifest } from "../generated/validators";
import { isUnsafeRelativePath } from "./path-policy";

export interface ChapterNode {
  type: "chapter";
  id: string;
  label?: string;
  title: string;
  path: string;
}

export interface PartNode {
  type: "part";
  id: string;
  title: string;
  children: TocNode[];
}

export type TocNode = ChapterNode | PartNode;

export interface BookAppearance {
  material?: "cloth" | "paper" | "leather" | "plain";
  accent?: string;
}

export interface BookManifest {
  schemaVersion: 1;
  id?: string;
  title?: string;
  subtitle?: string;
  description?: string;
  authors?: string[];
  language?: string;
  status?: string;
  order?: number;
  updatedAt?: string;
  cover?: string;
  entry: string;
  entryConfigured: boolean;
  tags?: string[];
  appearance?: BookAppearance;
  chapters: TocNode[];
}

type BookManifestInput = Omit<BookManifest, "entry" | "entryConfigured" | "chapters"> & {
  entry?: string;
  chapters?: TocNode[];
};

export interface CatalogIssue {
  severity: "error" | "warning";
  code: string;
  filePath: string;
  jsonPointer?: string;
  message: string;
  suggestion?: string;
}

export type ParseResult<T> =
  | { ok: true; value: T; issues: CatalogIssue[] }
  | { ok: false; issues: CatalogIssue[] };

interface ValidationError {
  instancePath: string;
  message?: string;
}

interface StandaloneValidator {
  (data: unknown): boolean;
  errors?: ValidationError[] | null;
}

const validateBookManifest = generatedValidateBookManifest as StandaloneValidator;

function schemaIssue(error: ValidationError, filePath: string): CatalogIssue {
  return {
    severity: "error",
    code: "BOOK_MANIFEST_SCHEMA_INVALID",
    filePath,
    jsonPointer: error.instancePath || "/",
    message: error.message ?? "Book manifest does not match the schema.",
  };
}

function collectSemanticIssues(manifest: BookManifest, bookRoot: string): CatalogIssue[] {
  const issues: CatalogIssue[] = [];
  const check = (path: string, jsonPointer: string): void => {
    if (!isUnsafeRelativePath(path)) return;
    issues.push({
      severity: "error",
      code: "PATH_ESCAPES_BOOK_ROOT",
      filePath: `${bookRoot}/manifest.json`,
      jsonPointer,
      message: `Path must stay inside the book directory: ${path}`,
    });
  };

  check(manifest.entry, "/entry");
  if (manifest.cover) check(manifest.cover, "/cover");
  return issues;
}

export function parseBookManifest(raw: string, bookRoot: string): ParseResult<BookManifest> {
  let data: unknown;

  try {
    data = JSON.parse(raw);
  } catch (error) {
    return {
      ok: false,
      issues: [
        {
          severity: "error",
          code: "BOOK_MANIFEST_JSON_INVALID",
          filePath: `${bookRoot}/manifest.json`,
          message: error instanceof Error ? error.message : "Invalid JSON.",
        },
      ],
    };
  }

  if (!validateBookManifest(data)) {
    return {
      ok: false,
      issues: ((validateBookManifest.errors ?? []) as ValidationError[]).map((error) =>
        schemaIssue(error, `${bookRoot}/manifest.json`),
      ),
    };
  }

  const input = data as BookManifestInput;
  const manifest: BookManifest = {
    ...input,
    entry: input.entry ?? "index.md",
    entryConfigured: input.entry !== undefined,
    // Legacy chapter metadata is preserved by config writes but is deliberately
    // excluded from the runtime model: Manushelf only needs a book entry.
    chapters: [],
  };
  const issues = collectSemanticIssues(manifest, bookRoot);
  if (issues.some((issue) => issue.severity === "error")) return { ok: false, issues };

  return { ok: true, value: manifest, issues };
}
