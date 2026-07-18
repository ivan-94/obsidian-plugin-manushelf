import { render } from "preact";
import { useMemo } from "preact/hooks";

import type { CatalogBook } from "../../src/catalog/discovery";
import { LibrarySceneApp } from "../../src/ui/library-scene-app";

const REAL_BOOKS: CatalogBook[] = [
  { id: "observability", title: "阿里云可观测架构白皮书", subtitle: "OBSERVABILITY", appearance: { material: "cloth" as const } },
  { id: "cloud-native", title: "阿里云云原生与微服务实战小册", subtitle: "CLOUD NATIVE", appearance: { material: "paper" as const } },
  { id: "kubernetes", title: "后端开发者的 Kubernetes 与 ACK 实战小册", subtitle: "KUBERNETES · ACK", appearance: { material: "cloth" as const } },
  { id: "network", title: "后端开发者的阿里云网络小册", subtitle: "CLOUD NETWORK", appearance: { material: "cloth" as const } },
  { id: "hardware", title: "写给软件工程师的硬件开发入门", subtitle: "HARDWARE BASICS", appearance: { material: "leather" as const } },
].map((book) => ({
  rootPath: `outputs/books/${book.id}`,
  description: "",
  authors: [],
  tags: [],
  entryPath: `outputs/books/${book.id}/index.md`,
  chapterCount: 1,
  source: "manifest" as const,
  issues: [],
  navigable: true,
  ...book,
}));

function PrototypeApp(): preact.JSX.Element {
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const visualState = params.get("state") ?? "default";
  const books = useMemo(() => {
    if (visualState === "empty") return [];
    if (visualState === "long") {
      return REAL_BOOKS.map((book, index) => index === 0
        ? { ...book, title: "一本标题非常长、用于验证窄屏排版与书封构图的智能体系统设计手册" }
        : book);
    }
    if (visualState === "invalid") {
      return REAL_BOOKS.map((book, index) => index === 2 ? { ...book, navigable: false } : book);
    }
    if (visualState === "few") return REAL_BOOKS.slice(0, 3);
    return REAL_BOOKS;
  }, [visualState]);

  return (
    <LibrarySceneApp
      books={books}
      issues={[]}
      rowsPerPage={3}
      motionMode="full"
      themeSetting="system"
      quality="high"
      rendererSetting="auto"
      onOpenBook={() => undefined}
    />
  );
}

const fixture = document.getElementById("fixture");
if (!fixture) throw new Error("Visual fixture root is missing.");
render(<PrototypeApp />, fixture);
