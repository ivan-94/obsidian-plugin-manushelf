# 002：书库与图书协议

状态：`v1 canonical; implemented`

Canonical schemas：[library.schema.json](schemas/library.schema.json)、[book-manifest.schema.json](schemas/book-manifest.schema.json)

## 1. 目标

Manushelf 把书库根目录的每个直接子目录视为一本书。协议优先满足零配置：

- 目录内存在 `index.md` 时优先作为入口；否则使用目录直属 Markdown 自然排序后的第一项。
- 书名取入口 Markdown 的第一个 H1，缺失时使用目录名。
- 描述取入口 Markdown 的第一个有效正文段落。
- 封面自动发现 `cover.webp/png/jpg/jpeg/avif/gif` 或 `assets/cover.*`。
- 自动发现结果会预填到编辑界面；用户可覆盖书名、描述、封面和入口，也可逐项恢复自动发现。
- 只有存在用户覆盖时才需要最小 `manifest.json`。
- 不推断、不配置章节；阅读结构由 Markdown 链接与 Obsidian 自身承担。

所有路径保留 Unicode、空格、括号和标点，不改名、不 slugify。

## 2. 目录模型

```text
books/
  index.library
  第一册书/
    index.md
    cover.webp
  第二册书/
    manifest.json
    start.md
    assets/
      cover.jpg
```

发现仅扫描书库根目录的直接子目录；不会把 `assets/`、`reader/` 或其他嵌套目录识别成独立图书。

## 3. `index.library`

`.library` 是 JSON 文件，并通过 Obsidian 自定义 FileView 直接打开。最小内容：

```json
{
  "schemaVersion": 1
}
```

完整字段：

| 字段 | 必填 | 默认 | 含义 |
| --- | --- | --- | --- |
| `schemaVersion` | 是 | — | 当前固定为 `1` |
| `title` | 否 | 所在目录名 | 书库显示名 |
| `root` | 否 | `.` | 相对 `.library` 所在目录的书库根目录 |
| `includeUnmanagedBooks` | 否 | `true` | 是否展示没有 manifest、但有直属 Markdown 的目录 |
| `sort.by` | 否 | `order` | `order`、`title` 或 `updatedAt` |
| `sort.direction` | 否 | `asc` | `asc` 或 `desc` |
| `rowsPerPage` | 否 | `3` | 每页 1–3 行，列数由当前 leaf 宽度决定 |

空 `.library` 作为兼容输入等价于最小内容；新建界面总是写出合法 JSON。

## 4. 可选 `manifest.json`

自动发现足够时无需 manifest。用户只覆盖入口时，最小内容为：

```json
{
  "schemaVersion": 1,
  "entry": "reader/start.md"
}
```

| 字段 | 必填 | 规则 |
| --- | --- | --- |
| `schemaVersion` | 是 | 当前固定为 `1` |
| `title` | 否 | 1–300 字符；缺失时取入口 H1 或目录名 |
| `description` | 否 | 1–4000 字符；缺失时取入口首个正文段落 |
| `cover` | 否 | 书目录内已有的受支持图片相对路径 |
| `entry` | 否 | 书目录内已有的 `.md` 相对路径；缺失时自动发现 |

旧版本的 `id`、`authors`、`appearance`、`chapters` 和未来未知字段仍可读取并原样保留，确保升级不会破坏现有数据。界面只管理 `title`、`description`、`cover` 与 `entry`，仍不配置章节。

当用户把任一字段恢复为自动发现：

- 不存在 manifest：不创建文件。
- 已存在 manifest：仅移除对应覆盖字段，保留其他未知或旧字段。

## 5. 发现与显示优先级

每个直接子目录按以下顺序处理：

1. 有合法 `manifest.json`：显式字段覆盖自动发现；未写字段继续自动发现。
2. manifest 无效：显示该书的诊断，不静默回退。
3. 无 manifest 且存在直属 Markdown：优先 `index.md`，否则取自然排序后的第一项，零配置展示。
4. 其他目录：忽略。

| 显示字段 | 优先级 |
| --- | --- |
| title | manifest title → 入口 H1 → 目录名 |
| description | manifest description → 入口首段 → 空说明 |
| entry | manifest entry → 直属 `index.md` → 直属 Markdown 自然排序第一项 |
| cover | manifest cover → 自动发现 `cover.*` / `assets/cover.*` → 资产纹理 fallback |
| accent | manifest appearance.accent → 基于稳定 book id 的确定性色 |

搜索使用展示 title 与 description。Manushelf 不扫描章节、不计算阅读顺序。

## 6. 路径与写入安全

- 所有运行时读写只通过 Obsidian Vault API。
- entry 必须是相对路径，只允许 `/`，拒绝绝对路径、反斜杠、NUL 与任何逃出书目录的 `..`。
- entry 只允许 `.md`，并在保存界面中从书目录内现有 Markdown 文件列表选择。
- cover 只允许书目录内现有的 png/jpeg/webp/gif/avif；不接受远程 URL 或 `file://`。
- 文本作为纯文本渲染，不使用未清洗的 `innerHTML`。
- 更新已有 JSON 时使用 `vault.process` 检测外部编辑冲突，并保留插件不认识的字段。
- 单个图书目录读取失败只产生该书诊断，不中断整个书库。
- 显式重复 book id 会阻止冲突图书导航，避免错误打开另一册书。

## 7. 创建与管理入口

普通用户不需要编辑 JSON：

- 文件夹菜单 **在此创建书库**：创建 `index.library` 并立即打开。
- 文件夹菜单 **作为书库打开**：不创建文件，临时浏览该目录。
- `.library` 文件菜单或 view action **编辑书库**：编辑标题、root、是否包含零配置图书、排序和行数。
- 图书文件夹菜单 **编辑图书信息**：自动预填书名、描述、封面与入口；可选择目录内现有文件、显式覆盖或恢复自动发现。
- 文件夹临时视图 action **保存为书库**：持久化为 `index.library`。

同名 `index.library` 已存在时不覆盖；已打开的 `.library` 被外部修改后自动刷新。

## 8. 诊断合同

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

诊断出现在可展开面板中；WebGL 不可用时仍通过可访问列表展示并允许打开有效图书。

## 9. Source Manifest

### Sources

- 用户指令（2026-07-17 至 2026-07-18）：书库目录、`.library`、图书协议、3D 交互和生产化要求。
- 用户范围修订（2026-07-18）：不配置章节；图书信息界面管理书名、描述、封面和入口，自动发现优先、用户覆盖可选。
- 真实验收书库：`/Users/ivan/workspace/ai/ai_llm_wiki/outputs/books/`。
- Schema 与实现：`schemas/`、`src/catalog/`、`src/ui/config-modals.ts`、`src/main.ts`。

### Verification

- 单元测试覆盖 `index.md`/自然排序入口、封面发现、覆盖字段最小写入、恢复自动、未知字段保留、路径逃逸、重复 id 与单书失败隔离。
- 真实书库集成测试断言发现 5 本图书，入口均为 `index.md`，章节计数均为 0。
