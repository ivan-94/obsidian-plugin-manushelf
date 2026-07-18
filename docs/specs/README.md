# Manushelf 规格索引

状态：`0.9 production candidate implementation`
更新时间：2026-07-18

插件 ID：`manushelf`

显示名：`Manushelf`

## 当前产品

Manushelf 把书库目录的直接子目录解释为图书，并以响应式、主题感知的 Three.js 拟物书架展示。图书默认打开自己的 `index.md`；只有例外入口需要通过界面选择，用户不必手写 JSON，也不必配置章节。

稳定入口有两种：

1. `books/index.library`：可同步、可链接、可恢复的 Obsidian 自定义文件视图。
2. 目录右键 **作为书库打开**：不创建 marker 文件的临时视图，可再保存为 `.library`。

主界面只保留搜索与分页。创建和管理使用 Obsidian 命令、目录/文件菜单及 view actions。

## 文档地图

| 文档 | 作用 | 当前性 |
| --- | --- | --- |
| [001-product-and-ux-spec.md](001-product-and-ux-spec.md) | 初始产品、交互和验收基线 | 历史基线；章节相关内容由 002/007 覆盖 |
| [002-library-and-book-protocol.md](002-library-and-book-protocol.md) | `.library`、默认入口、最小 manifest、路径和管理合同 | **Canonical** |
| [003-plugin-architecture.md](003-plugin-architecture.md) | 插件模块、生命周期与测试架构 | 架构基线；品牌 ID 保留的 view type 是兼容实现细节 |
| [004-delivery-plan.md](004-delivery-plan.md) | v1 垂直切片与风险门 | 历史实施记录 |
| [005-pbr-visual-redesign-v2.md](005-pbr-visual-redesign-v2.md) | CSS 路线失败证据、Three.js/PBR/GLB/HDR 重构 | **视觉 Canonical** |
| [006-phase-1-visual-prototype-report.md](006-phase-1-visual-prototype-report.md) | v2 资产、原型和审美循环证据 | 已完成报告 |
| [007-production-and-marketplace-roadmap.md](007-production-and-marketplace-roadmap.md) | 名称、设置、生产工程、发布 Gate | **发布 Canonical** |
| [schemas/library.schema.json](schemas/library.schema.json) | `.library` JSON Schema | Canonical |
| [schemas/book-manifest.schema.json](schemas/book-manifest.schema.json) | 可选图书 manifest Schema | Canonical |

## 已定决策

| 决策 | 选择 |
| --- | --- |
| 名称 / ID | Manushelf / `manushelf` |
| 持久入口 | `.library` FileView |
| 无文件入口 | folder context menu + command |
| 图书单位 | 书库根目录的直接子目录 |
| 默认入口 | `<book>/index.md` |
| 配置 UI | 只选择例外入口；不配置章节 |
| 渲染 | semantic DOM control plane + Three.js scene |
| 材质 | Blender 自制几何 + 可追溯 CC0 PBR/HDR；CSS 不模拟材质 |
| 打开动画 | scene promise 完成后才导航；支持取消与恢复 |
| 响应式 | 以当前 Obsidian leaf 宽度为准 |
| 主题 | 默认跟随系统，也可跟随 Obsidian或固定 light/dark |
| 降级 | WebGL 失败或用户指定时使用可访问封面列表 |
| 网络与隐私 | 离线、自包含、无账号/遥测/运行时请求 |

## 视觉基线

![浅色响应式书库](assets/responsive-library-reference.png)

![抽书与展开动效](assets/book-open-interaction-storyboard.png)

参考图定义材质和空间方向；真实实现优先满足容器响应、主题兼容、文本可读、键盘操作、reduced motion 与稳定帧率。

## Source Manifest

### Sources

- 用户指令与真实 Obsidian 验收反馈（2026-07-17 至 2026-07-18）。
- 用户范围修订：图书 UI 只配置入口，默认 `index.md`，不配置章节。
- 真实书库：`/Users/ivan/workspace/ai/ai_llm_wiki/outputs/books/`。
- Obsidian 官方 API / Views / Vault / Plugin guidelines / Mobile development 文档。
- Three.js WebGLRenderer、资源释放与 GLTF/HDR 加载文档。
- 资产来源：`assets-source/provenance/source-manifest.json`。

### Produced artifacts

- 7 份规格/报告、2 份 JSON Schema、示例、视觉参考与失败证据。
- 插件源码、配置界面、生产构建、自动测试、CI/release workflow 和三文件发布包。

### Verification target

- `npm run check` 与 `npm run release:check`。
- llm wiki 真实 Obsidian vault 回归。
- 上架前补齐桌面长时运行与 iOS/Android 验收。
