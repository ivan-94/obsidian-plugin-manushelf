# Tactile Library

Tactile Library 把 Obsidian vault 中的目录变成一个浅色、高拟物、可响应的书库。书架会随 leaf 宽度显示 2、3、4 或 6 列；页面只保留搜索和分页。点击图书时，书会先从架上抽出并展开封面，再进入入口 Markdown 页面。

> 当前状态：v0.1 的协议、目录发现、入口和导航已完成，但 CSS 拟物渲染未通过 2026-07-17 的真实 Obsidian 视觉验收。v2 Phase 1 已完成独立 Three.js + Blender GLB + CC0 PBR/HDR 视觉原型，正在等待静态质感验收；通过前不接入 Obsidian 业务层。实现证据见 [Phase 1 视觉原型报告](docs/specs/006-phase-1-visual-prototype-report.md)。

## 当前能力

- 通过 `index.library` 打开稳定的书库视图。
- 通过目录右键“作为书库打开”，或命令面板的 `Open current folder as library` 直接浏览目录。
- 优先读取每本书的 `manifest.json`；已有的扁平 `index.md` 书目录可零迁移展示。
- 使用 Obsidian Vault API 读取文件，兼容桌面端和移动端。
- v0.1 使用 semantic DOM、CSS 3D 与 Web Animations API；该可见渲染将在 v2 中被 Three.js GLB/PBR scene 替换，reduced-motion 合同保留。
- 校验入口、章节和封面路径，拒绝绝对路径与 `..` 越界路径。

## 开发与构建

需要 Node.js 20 或更高版本：

```bash
npm install
npm run check
```

构建生成 `main.js`。将下面三个运行时文件复制到 `<vault>/.obsidian/plugins/tactile-library/`，再在 Obsidian 的社区插件设置中启用：

```text
manifest.json
main.js
styles.css
```

### 预览 v2 PBR 原型

首次运行会校验并下载已登记的 CC0 PBR/HDR 资产，再通过 Blender 脚本生成 `.blend` 和 GLB：

```bash
npm run assets:build
npm run visual:serve
```

浏览器打开 `http://127.0.0.1:4173/tests/visual/v2.html`。自动生成桌面、平板、手机及异常状态截图：

```bash
npm run visual:capture
```

## 创建书库

在书库目录下创建 `index.library`。空文件即可使用默认配置，也可以写入：

```json
{
  "schemaVersion": 1,
  "title": "我的书库",
  "root": ".",
  "includeUnmanagedBooks": true,
  "sort": { "by": "order", "direction": "asc" },
  "rowsPerPage": 3
}
```

每个直接子目录代表一本书。推荐在书目录中放置 `manifest.json`：

```json
{
  "schemaVersion": 1,
  "id": "designing-agent-systems",
  "title": "Designing Agent Systems",
  "description": "A practical field guide.",
  "authors": ["Ivan"],
  "entry": "index.md",
  "cover": "cover.webp",
  "chapters": [
    {
      "type": "chapter",
      "id": "intro",
      "label": "00",
      "title": "Introduction",
      "path": "00-introduction.md"
    }
  ]
}
```

完整协议、JSON Schema、响应式规则和架构决策见 [docs/specs/README.md](docs/specs/README.md)。

## 兼容模式

当子目录没有 `manifest.json`、但有 `index.md` 时，插件会在内存中生成 virtual manifest：标题取 frontmatter/H1/目录名，描述取 frontmatter/首段正文，章节按同级 Markdown 文件的自然顺序排列。兼容模式不会修改 vault。

## Source Manifest

- 用户需求与视觉确认：2026-07-17 当前 Codex 任务。
- 产品、协议和架构来源：[docs/specs/README.md](docs/specs/README.md) 及其 Source Manifest。
- 实现验证：9 个测试文件、14 项测试；真实 `outputs/books/` 集成样本为 5 本书、107 个章节；生产 `main.js` 为 68,161 bytes。
