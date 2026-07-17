export function isUnsafeRelativePath(path: string): boolean {
  return (
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("\0") ||
    /^[a-z][a-z0-9+.-]*:/i.test(path) ||
    path.split("/").some((segment) => segment === "..")
  );
}
