# 002：书库与图书协议

状态：`v1 protocol implemented; v2 visual fallback amended by 005`  
Canonical schemas：[library.schema.json](schemas/library.schema.json)、[book-manifest.schema.json](schemas/book-manifest.schema.json)

> 2026-07-17 v2 修订：协议和路径语义不变；“程序化封面”的可见实现不得使用 CSS gradient/noise。真实验收样本必须提供专用 cover asset，其他缺封面图书使用 005 规定的 asset-backed texture fallback。

## 1. 设计原则

- 路径可携带中文、空格、括号和标点；插件不得改名或 slugify 真实文件。
- `id` 是机器稳定标识，title 是可变的人类名称。
- manifest 中数组顺序是阅读顺序，不把 `05A`、`4.5`、`A` 强制转成数字。
- 所有路径都相对所属文件所在目录，并在运行时规范化为 vault-relative path。
- manifest 是权威；目录推断只是为了兼容尚未迁移的书。
- 扫描与浏览默认只读；生成 manifest 是独立、显式、可预览的 P1 命令。

## 2. 目录模型

```text
books/
  index.library
  写给软件工程师的硬件开发入门/
    manifest.json
    cover.webp
    index.md
    00-前言.md
    01-第一章.md
    assets/
  另一册书/
    manifest.json
    index.md
```

v1 discovery 只检查 `books/` 的直接子目录：

```text
<library-root>/<book-folder>/manifest.json
<library-root>/<book-folder>/index.md        # compatibility fallback
```

不会递归把 `<book-folder>/reader/`、`assets/`、`code-examples/`、`specs/` 解释成独立书籍或章节。

## 3. `index.library`

`.library` 是 JSON 文本文件。最小合法内容：

```json
{
  "schemaVersion": 1
}
```

推荐内容见 [examples/index.library](examples/index.library)：

```json
{
  "schemaVersion": 1,
  "title": "AI Books",
  "root": ".",
  "includeUnmanagedBooks": true,
  "sort": {
    "by": "order",
    "direction": "asc"
  },
  "rowsPerPage": 3
}
```

字段：

| 字段 | 必填 | 默认 | 含义 |
| --- | --- | --- | --- |
| `schemaVersion` | 是 | — | v1 固定为 `1` |
| `title` | 否 | 父目录名 | Obsidian view 的显示名 |
| `root` | 否 | `.` | 相对 `.library` 父目录的书库根目录 |
| `includeUnmanagedBooks` | 否 | `true` | 是否为只有 `index.md` 的目录生成 virtual manifest |
| `sort.by` | 否 | `order` | `order`、`title` 或 `updatedAt` |
| `sort.direction` | 否 | `asc` | `asc` 或 `desc` |
| `rowsPerPage` | 否 | `3` | 每页书架行数，范围 1–5；列数由容器决定 |

空 `.library` 文件可以作为兼容输入，等价于 `{ "schemaVersion": 1 }`，但新建命令必须写出合法 JSON，便于同步、审查和后续升级。

## 4. 图书 `manifest.json`

示例：

```json
{
  "schemaVersion": 1,
  "id": "backend-kubernetes-ack",
  "title": "后端开发者的 Kubernetes 与 ACK 实战小册",
  "description": "沿着后端服务的运行时生命线理解 Kubernetes 与 ACK。",
  "authors": ["Ivan"],
  "language": "zh-CN",
  "status": "draft",
  "order": 20,
  "cover": "assets/cover.webp",
  "entry": "00-前言-后端开发者为什么要学-K8s.md",
  "tags": ["kubernetes", "ack", "backend"],
  "appearance": {
    "material": "cloth",
    "accent": "#61766B"
  },
  "chapters": [
    {
      "type": "chapter",
      "id": "preface",
      "label": "00",
      "title": "前言：后端开发者为什么要学 K8s",
      "path": "00-前言-后端开发者为什么要学-K8s.md"
    },
    {
      "type": "part",
      "id": "runtime-foundations",
      "title": "运行时基础",
      "children": [
        {
          "type": "chapter",
          "id": "job",
          "label": "05A",
          "title": "Job：一次性任务与批处理",
          "path": "05A-Job-一次性任务-批处理与发布前置动作.md"
        }
      ]
    }
  ]
}
```

完整示例位于 [examples/manifest.json](examples/manifest.json)。

### 顶层字段

| 字段 | 必填 | 规则 |
| --- | --- | --- |
| `schemaVersion` | 是 | v1 固定为 `1` |
| `id` | 是 | 稳定 ASCII id：小写字母、数字、`.`、`_`、`-`；改标题时不改 id |
| `title` | 是 | 用户可见书名，支持 Unicode |
| `description` | 是 | 一段可用于搜索和详情的纯文本 |
| `entry` | 是 | 点击书后进入的 Markdown 相对路径 |
| `chapters` | 是 | 至少一个 chapter/part；数组顺序即 canonical reading order |
| `cover` | 否 | 相对图片路径；缺失时使用 asset-backed texture fallback 并产生诊断 |
| `subtitle` | 否 | 副标题 |
| `authors` | 否 | 作者名数组 |
| `language` | 否 | 例如 `zh-CN` |
| `status` | 否 | 展示用自由字符串，不驱动权限或导航 |
| `order` | 否 | 图书在 `sort.by=order` 时的顺序；相同值再按 title |
| `updatedAt` | 否 | ISO 日期或日期时间文本 |
| `tags` | 否 | 搜索与未来筛选使用 |
| `appearance` | 否 | 程序化书体材质和强调色；不能覆盖可访问性策略 |

### 目录节点

- `chapter`：必需 `id`、`title`、`path`；`label` 保留 `05A`、`04.5`、`A` 等人类编号。
- `part`：必需 `id`、`title`、非空 `children`；children 可递归包含 part/chapter。
- 同一本书中所有 node `id` 必须全局唯一。
- `entry` 不强制出现在 chapters 中，但必须是存在的 `.md` 文件。

## 5. 路径安全合同

JSON Schema 负责形状校验，runtime validator 还必须执行：

1. 使用 `normalizePath()`，将 manifest-relative path 解析成 vault-relative path。
2. 拒绝绝对路径、反斜杠路径、空路径、NUL 和任何规范化后逃出 book root/library root 的 `..`。
3. `entry` 与 chapter 只允许 `.md`；cover 只允许 `.png/.jpg/.jpeg/.webp/.gif/.avif`。
4. v1 不加载远程 `http(s)` cover，不拼 `file://`。
5. 使用 `vault.getFileByPath()` 查存在性，使用 `vault.getResourcePath()` 得到封面 URL。
6. 将 title/description/author 当纯文本插入 DOM，不使用未清洗的 `innerHTML`。

路径比较必须按完整 Unicode vault path 进行，不能先转小写或重写标点。

## 6. 发现与优先级

每个直接子目录的决策顺序：

1. 有合法 `manifest.json`：manifest 是权威来源。
2. 有 manifest 但无效：显示该书的诊断卡，不回退猜测，以免掩盖协议错误。
3. 无 manifest、有 `index.md` 且 `includeUnmanagedBooks=true`：生成 virtual manifest。
4. 其他目录：忽略。

字段提取优先级：

| 字段 | 优先级 |
| --- | --- |
| title | manifest → index H1 → 目录名 |
| description | manifest → index H1 后第一段有效正文 → 空说明 |
| entry | manifest → `index.md` |
| chapter title | manifest → frontmatter `title` → H1 → 文件名 |
| chapter order | manifest 数组 → frontmatter index → 兼容文件名前缀 |
| cover | manifest → `cover.*` / `assets/cover.*` → asset-backed texture fallback |

## 7. Virtual manifest 兼容模式

兼容模式只读取书目录根层 Markdown：

- 首选 frontmatter `page_type: book-chapter` / `book-appendix`。
- 没有 frontmatter 时，接受以 `00-`、`05A-`、`04.5-`、`appendix-` 等明确顺序前缀开头的根层 Markdown。
- 排除 `index.md`、`plan.md`、`sources.md`、`editorial-review.md`、`revision-plan.md`、`delivery-checklist.md` 和 README。
- 不递归进入子目录；嵌套读者版必须在真实 manifest 中显式选择。
- 兼容排序 token 保持为字符串，并使用 natural comparator；不能 `parseInt("05A")`。

缺封面 fallback 根据 `book id/folder path` 稳定选择预制的真实纸/布纹理，并以 CanvasTexture 排版书名；不得用 CSS gradient/noise 模拟材质。真实 5 本书的 v2 视觉验收不允许使用 fallback。

## 8. 真实书库兼容基线

`/Users/ivan/workspace/ai/ai_llm_wiki/outputs/books/` 的 2026-07-17 基线：

| 指标 | 现场值 |
| --- | ---: |
| 书目录 | 5 |
| `manifest.json` | 0 |
| `.library` | 0 |
| 有 `index.md` | 5/5 |
| 默认正文/附录 | 107 |
| 专用封面 | 0 |
| 现有图片 | 130，均为章节图、架构图或截图 |

兼容注意事项：

- 硬件书另有 `reader/` 3 篇替代稿；默认不与根层素材稿合并。
- K8s 书存在 `05A`。
- 网络书存在 `4.5` 和 appendix。
- 可观测白皮书的 index 与 25 章没有 frontmatter，只能用 H1/文件名推导。
- `.DS_Store`、assets、code-examples、specs 和嵌套 README 必须忽略。

P0 兼容测试应断言：发现 5 本书；virtual manifest 识别 107 篇默认正文/附录；不会把 3 篇 reader 稿重复加入。

## 9. 诊断模型

每个问题至少包含：

```ts
interface CatalogIssue {
  severity: "error" | "warning";
  code: string;
  filePath: string;
  jsonPointer?: string;
  message: string;
  suggestion?: string;
}
```

稳定错误码示例：

- `LIBRARY_JSON_INVALID`
- `BOOK_MANIFEST_SCHEMA_INVALID`
- `BOOK_ID_DUPLICATE`
- `NODE_ID_DUPLICATE`
- `PATH_ESCAPES_BOOK_ROOT`
- `ENTRY_NOT_FOUND`
- `CHAPTER_NOT_FOUND`
- `COVER_NOT_FOUND`
- `VIRTUAL_MANIFEST_INCOMPLETE`

warning 不阻断书卡；error 阻断该书导航，但不影响其他书。

## 10. 版本升级

- v1 reader 只接受 `schemaVersion: 1`。
- 遇到更高版本时显示 `SCHEMA_VERSION_UNSUPPORTED`，不能猜测降级。
- 将来新增可选字段可以保持 v1；改变语义或 required 字段必须升 schemaVersion。
- JSON Schema 是外部合同，runtime validator 的 path/existence/unique-id 规则是第二层合同；两者都要测试。

## 11. Source Manifest

### Sources

- [规格索引的 Source Manifest](README.md#source-manifest)。
- 当前 5 本书的 `index.md`、章节 frontmatter、文件名与资产只读审计。

### Produced artifacts

- 本协议文档、两份 JSON Schema 与两份可复制示例。

### Key decisions

- 只扫描直接子目录；manifest 无效不静默回退；virtual manifest 从不写盘。
- chapter label 使用字符串，数组顺序为 canonical order。

### Verification evidence

- 审计确认章节编号同时存在整数、`05A`、`4.5` 与 appendix；盲目数值排序会丢信息。
- 审计确认无专用封面，首章横图不适合自动裁成 2:3。

### Open questions / risks

- P1 是否需要支持一书多 edition；v1 通过 manifest 显式选择单一 reading order，不引入 edition 模型。
