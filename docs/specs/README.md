# Tactile Library 规格索引

状态：`v0.1 visual rejected; v2 Phase 1 ready for visual acceptance`
更新时间：2026-07-17  
目标插件 ID：`tactile-library`  
目标显示名：`Tactile Library`

## 结论先行

Tactile Library 是一个 Obsidian 社区插件：它把 vault 中一个“书库目录”的直接子目录解释为图书，并在自定义视图里以浅色、高拟物、可响应的书架呈现。点击一本书后，界面先完成“抽出—转正—展开”动画，再进入该书的入口 Markdown 页面。

v1 已完成协议、发现、入口和导航闭环，但 CSS 拟物路线在真实 Obsidian 视觉验收中被否决。v2 保留数据与产品能力，重做可见渲染和动效：

1. `books/index.library` 是稳定、可同步、可链接的主入口。
2. 文件夹右键“作为书库打开”和命令面板是无需 marker 文件的快捷入口。
3. `books/<book>/manifest.json` 是图书的权威协议；没有 manifest 但存在 `index.md` 的目录通过只读兼容模式生成 virtual manifest。
4. 主界面只有搜索和分页；书架、书籍、阴影和材质是表现层，不增加多余工具栏。
5. v2 使用 semantic DOM control plane + Three.js shared scene + GLB/PBR/HDR；CSS 不再绘制书架、书体和材质。
6. 所有运行时文件访问只走 Obsidian Vault API，目标是 `isDesktopOnly: false`。

## 规格文档

| 文档 | 解决的问题 |
| --- | --- |
| [001-product-and-ux-spec.md](001-product-and-ux-spec.md) | 产品边界、入口、响应式、动效、无障碍和用户验收标准 |
| [002-library-and-book-protocol.md](002-library-and-book-protocol.md) | `.library` 与 `manifest.json` 协议、发现规则、兼容模式和路径安全 |
| [003-plugin-architecture.md](003-plugin-architecture.md) | 插件模块、Obsidian API、渲染方案、生命周期、性能与测试 |
| [004-delivery-plan.md](004-delivery-plan.md) | 垂直切片、完成条件、风险门和实施顺序 |
| [005-pbr-visual-redesign-v2.md](005-pbr-visual-redesign-v2.md) | v1 失败证据、Three.js/PBR 核心架构、资产管线、动效与 v2 验收门 |
| [006-phase-1-visual-prototype-report.md](006-phase-1-visual-prototype-report.md) | Phase 1 实现、截图审美循环、响应式证据、资产预算与进入 Phase 2 的验收门 |
| [schemas/library.schema.json](schemas/library.schema.json) | `index.library` JSON Schema |
| [schemas/book-manifest.schema.json](schemas/book-manifest.schema.json) | 图书 `manifest.json` JSON Schema |
| [examples/index.library](examples/index.library) | 最小书库配置示例 |
| [examples/manifest.json](examples/manifest.json) | 图书协议示例 |

## 已定决策

| 决策 | 选择 | 原因 |
| --- | --- | --- |
| 主入口 | `index.library` | `registerExtensions` 与 `registerView` 是公开 API；文件可同步、可恢复、可链接 |
| 文件夹入口 | 右键菜单 + 命令 | Obsidian 没有公开的 folder-click 接管 API，不依赖内部 DOM |
| 图书发现 | 只扫描书库根目录的直接子目录 | 避免把 `assets/`、`code-examples/`、`reader/` 中的文件误识别为书 |
| 权威数据 | manifest 优先 | 顺序、入口、封面和章节不依赖猜测 |
| 旧书兼容 | `index.md` virtual manifest | 当前 5 本书均没有 manifest；兼容模式不修改 vault |
| 渲染真相源 | Catalog/DOM 是语义真相源；Three scene 是可见真相源 | 保留无障碍与测试，同时让真实几何/光照承担视觉 |
| v1 动画 | 已否决：CSS 3D + WAAPI DOM clone | 真实截图证明空间连续性和材质不达标 |
| v2 动画 | 同一 Object3D + Three scene timeline + GLB clips | 抽出、转正、封面和纸页保持同一空间对象 |
| Three.js | v2 核心，不再是条件增强 | PBR 光照、真实遮挡、骨骼封面和连续相机空间已成为硬验收 |
| 运行时体积 | 目标 6–12MB、硬上限 15MB，已接受 | 基础 GLB/PBR/HDR 内嵌后仍保持离线、自包含的三文件安装 |
| 材质来源 | Blender 自制几何；CC0 扫描表面/HDRI；imagegen 仅用于封面插画 | 保证真实 PBR 一致性、许可证可追溯和动画 pivot 可控 |
| 响应式基准 | Obsidian leaf 容器宽度 | split pane、移动端与 pop-out 不能可靠映射为传统设备断点 |
| 封面缺失 | 中性纸封纹理 + 确定性标题排版，并显示诊断 | 当前 130 张图片都是章节图/截图，不应强裁成 2:3 封面；降级样本不进入视觉验收 |

## 视觉基线

响应式书架：

![浅色响应式书库](assets/responsive-library-reference.png)

选书到阅读页的动效关键帧：

![抽书与展开动效](assets/book-open-interaction-storyboard.png)

视觉稿是方向基线，不是像素级实现合同。真实实现必须优先满足容器响应、主题兼容、文本可读、键盘操作和 reduced-motion。

## 已确认的运行时预算

用户已接受 v2 的自包含 `main.js` 目标 6–12MB、硬上限 15MB。

Obsidian 官方安装只下载 `main.js/manifest.json/styles.css`；基础 GLB/PBR/HDR 必须内嵌才能离线、自包含安装。具体预算、材质获取与 provenance 规则见 [005](005-pbr-visual-redesign-v2.md#16-已确认重大决策)。

## Source Manifest

### Sources

- 用户指令（2026-07-17）：为 `outputs/books/` 规划 Obsidian 拟物书库插件；定义 `.library` 与图书 manifest；支持 3D 选书动画；规格落在本目录。
- 用户视觉验收反馈（2026-07-17）：v1 不够拟物、动画不流畅；禁止继续使用 CSS 手工模拟材质。失败截图见 [v1-acceptance-failure-2026-07-17.png](assets/v1-acceptance-failure-2026-07-17.png)。
- 真实书库：`/Users/ivan/workspace/ai/ai_llm_wiki/outputs/books/`。
- 用户确认的视觉方向：本目录的 `assets/responsive-library-reference.png`。
- Obsidian 官方 API 类型定义：https://github.com/obsidianmd/obsidian-api/blob/master/obsidian.d.ts
- Obsidian Views 指南：https://docs.obsidian.md/Plugins/User%20interface/Views
- Obsidian Vault 指南：https://docs.obsidian.md/Plugins/Vault
- Obsidian 插件指南：https://docs.obsidian.md/Plugins/Releasing/Plugin%20guidelines
- Obsidian 移动端开发：https://docs.obsidian.md/Plugins/Getting%20started/Mobile%20development
- Three.js WebGLRenderer：https://threejs.org/docs/pages/WebGLRenderer.html
- Three.js 资源清理：https://threejs.org/manual/en/how-to-dispose-of-objects.html
- MDN CSS transforms：https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Transforms
- MDN Web Animations API：https://developer.mozilla.org/en-US/docs/Web/API/Web_Animations_API
- MDN container queries：https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries
- MDN reduced motion：https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-reduced-motion

### Produced artifacts

- 本目录中的 6 份规格/报告、2 份 JSON Schema、2 份示例、2 张视觉参考图和 1 张真实失败证据截图。
- 可运行插件源码、生产构建、测试与开发文档；入口见仓库根目录 `README.md`。

### Key decisions

- 使用公开 API 的 `.library`、文件夹右键和命令入口；不接管文件夹单击。
- manifest 权威、virtual manifest 只读兼容。
- v1 CSS 视觉路线已被真实验收否决；v2 使用 Three.js shared scene、GLB/PBR/HDR 和同一 Object3D 动效。
- 用户接受 v2 的 6–12MB 目标、15MB 硬上限；材质采用 Blender 自制几何 + 可追溯 CC0 扫描资产，imagegen 只承担封面插画。

### Verification evidence

- 只读审计确认现有书库有 5 个书目录、107 篇默认正文/附录、0 个 `manifest.json`、0 个 `.library`、0 个专用封面。
- 官方 `obsidian.d.ts` 已核对 `registerView`、`registerExtensions`、`file-menu`、Vault events、`getResourcePath`、`openLinkText` 与 `setViewState`。
- 视觉资产已验证为有效 PNG：响应式稿 `1536×1024`，交互稿 `1923×818`。
- v0.1 实现通过 9 个测试文件、14 项测试；真实 `outputs/books/` 集成样本识别为 5 本书、107 个章节。
- TypeScript 严格类型检查和生产构建通过；运行时 `main.js` 为 68,161 bytes，低于 150 KB 预算。
- 真实 Obsidian v1 截图证明 CSS 书体出现 DOM 背板、平面材质、失衡空架和不连续动效，因此触发并通过原 Three.js 启用门。

### Open questions / risks

- `.library` 扩展名可能和未来其他插件冲突，官方 API 没有扩展名冲突协商机制。
- 当前书库没有专用封面；v2 验收要求当前 5 本拥有真实 2:3 cover asset。
