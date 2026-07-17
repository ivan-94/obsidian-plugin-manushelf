import { validateLibraryConfig as generatedValidateLibraryConfig } from "../generated/validators";
import type { CatalogIssue, ParseResult } from "./book-manifest";
import { isUnsafeRelativePath } from "./path-policy";

export interface LibraryConfig {
  schemaVersion: 1;
  title?: string;
  root: string;
  includeUnmanagedBooks: boolean;
  sort: {
    by: "order" | "title" | "updatedAt";
    direction: "asc" | "desc";
  };
  rowsPerPage: number;
}

type LibraryConfigInput = Partial<LibraryConfig> & { schemaVersion: 1 };

const DEFAULT_CONFIG: LibraryConfig = {
  schemaVersion: 1,
  root: ".",
  includeUnmanagedBooks: true,
  sort: { by: "order", direction: "asc" },
  rowsPerPage: 3,
};

interface ValidationError {
  instancePath: string;
  message?: string;
}

interface StandaloneValidator {
  (data: unknown): boolean;
  errors?: ValidationError[] | null;
}

const validateLibraryConfig = generatedValidateLibraryConfig as StandaloneValidator;

function schemaIssue(error: ValidationError, filePath: string): CatalogIssue {
  return {
    severity: "error",
    code: "LIBRARY_SCHEMA_INVALID",
    filePath,
    jsonPointer: error.instancePath || "/",
    message: error.message ?? "Library configuration does not match the schema.",
  };
}

export function parseLibraryConfig(raw: string, filePath: string): ParseResult<LibraryConfig> {
  let data: unknown;

  if (raw.trim() === "") {
    data = { schemaVersion: 1 };
  } else {
    try {
      data = JSON.parse(raw);
    } catch (error) {
      return {
        ok: false,
        issues: [
          {
            severity: "error",
            code: "LIBRARY_JSON_INVALID",
            filePath,
            message: error instanceof Error ? error.message : "Invalid JSON.",
          },
        ],
      };
    }
  }

  if (!validateLibraryConfig(data)) {
    return {
      ok: false,
      issues: ((validateLibraryConfig.errors ?? []) as ValidationError[]).map((error) =>
        schemaIssue(error, filePath),
      ),
    };
  }

  const config = data as LibraryConfigInput;

  if (isUnsafeRelativePath(config.root ?? ".")) {
    return {
      ok: false,
      issues: [
        {
          severity: "error",
          code: "PATH_ESCAPES_LIBRARY_ROOT",
          filePath,
          jsonPointer: "/root",
          message: `Library root must stay relative to the marker file: ${config.root}`,
        },
      ],
    };
  }

  return {
    ok: true,
    value: {
      ...DEFAULT_CONFIG,
      ...config,
      sort: config.sort ?? DEFAULT_CONFIG.sort,
    },
    issues: [],
  };
}
