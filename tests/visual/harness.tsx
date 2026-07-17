import { render } from "preact";

import type { CatalogBook } from "../../src/catalog/discovery";
import { CssWaapiDriver } from "../../src/motion/css-waapi-driver";
import { LibraryApp } from "../../src/ui/library-app";

const TITLES = [
  "Agent 架构与设计模式",
  "AI 驱动的软件工程",
  "智能体测试与评估",
  "提示工程实践",
  "上下文工程",
  "可观测性手册",
  "人机协作设计",
  "长期记忆系统",
  "工具调用协议",
  "知识图谱方法",
  "多智能体编排",
  "可靠的生成式 UI",
];

function makeBook(title: string, index: number): CatalogBook {
  return {
    id: `fixture-book-${index}`,
    rootPath: `books/book-${index}`,
    title,
    description: `第 ${index + 1} 本实践手册，包含可执行的方法、案例与设计约束。`,
    authors: index % 3 === 0 ? ["Ivan"] : [],
    tags: index % 2 === 0 ? ["Agent", "工程"] : ["设计"],
    order: index,
    entryPath: `books/book-${index}/index.md`,
    appearance: index % 4 === 0 ? { material: "cloth", accent: "#758177" } : undefined,
    chapterCount: 12 + index,
    source: "manifest",
    issues: [],
    navigable: true,
  };
}

const params = new URLSearchParams(window.location.search);
const state = params.get("state") ?? "default";
let books = TITLES.map(makeBook);

if (state === "empty") books = [];
if (state === "few") books = books.slice(0, 5);
if (state === "long") {
  books = books.map((book, index) =>
    index === 0
      ? {
          ...book,
          title: "一本标题非常非常长、用于验证窄屏换行与书封层级不会崩坏的智能体系统设计手册",
        }
      : book,
  );
}
if (state === "invalid") {
  books = books.map((book, index) =>
    index === 2
      ? {
          ...book,
          navigable: false,
          issues: [
            {
              severity: "error",
              code: "ENTRY_NOT_FOUND",
              filePath: `${book.rootPath}/manifest.json`,
              message: "Book entry does not exist.",
            },
          ],
        }
      : book,
  );
}

const fixture = document.getElementById("fixture");
if (!fixture) throw new Error("Visual fixture root is missing.");

render(
  <LibraryApp
    books={books}
    rowsPerPage={3}
    onOpenBook={async (_book, sourceElement) => {
      if (state !== "open") return;
      const library = fixture.querySelector<HTMLElement>(".tactile-library");
      if (!library) return;
      const driver = new CssWaapiDriver(library, "full");
      await driver.openBook({ sourceElement });
    }}
  />,
  fixture,
);

if (state === "open") {
  window.setTimeout(() => fixture.querySelector<HTMLButtonElement>(".tactile-book-action")?.click(), 80);
}
