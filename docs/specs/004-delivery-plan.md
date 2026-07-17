# 004：实施与验收计划

状态：`v1 completed; visual delivery superseded by 005`

> 2026-07-17 v2 修订：Slice 0–2 的协议、发现和入口成果保留；Slice 3 的 CSS 书体/WAAPI 动效未通过真实视觉验收。原 Conditional Three.js spike 已提升为必做 v2 Phase 1–5，执行顺序和验收门见 [005 PBR 极致拟物视觉重构](005-pbr-visual-redesign-v2.md)。

## 1. 完成定义

v1 完成意味着用户可以在独立测试 vault 和真实 AI Wiki vault 中：

1. 打开 `.library` 或把一个目录作为书库打开。
2. 看到正确发现、可搜索、可分页、可响应的拟物书架。
3. 用鼠标、触摸或键盘选择一本书。
4. 看到可取消、可降级的抽出/展开动画。
5. 进入该书的原生 Markdown entry。
6. 在 manifest 错误、缺封面、resize、reduced motion 和移动端场景下仍有可解释结果。

规划不把“写了组件”视为完成；每个 slice 必须带自动化证据和可人工验收入口。

## 2. 垂直切片

### Slice 0：插件骨架与测试运行时

产出：

- 官方 sample plugin 风格的 TypeScript/esbuild 工程。
- plugin id `tactile-library`，`isDesktopOnly: false`。
- Vitest、browser harness、fixture vault。
- CI/build/lint/typecheck 命令。

退出条件：

- `npm run build` 产生可安装的 `main.js/manifest.json/styles.css`。
- fixture vault 能加载插件与空 Library View。
- 记录 `main.js` 大小与 onload 基线。

### Slice 1：协议、发现与诊断

产出：

- `.library` parser。
- book manifest schema + runtime semantic/path validator。
- direct-child discovery。
- virtual manifest adapter。
- typed diagnostics。

退出条件：

- schema/path/排序单测通过。
- synthetic fixtures 覆盖 manifest、无 manifest、invalid manifest、05A、4.5、appendix、reader nested。
- 对真实 `outputs/books/` 只读扫描得到 5 本书和 107 篇默认正文/附录。

### Slice 2：三入口与响应式书架

产出：

- `.library` FileView。
- folder ItemView + context menu + command。
- 搜索、2/3/4/6 列书架、分页、程序化封面、错误/空状态。
- Vault event 的 filtered debounce refresh。

退出条件：

- 三入口都能恢复正确 root。
- 360/600/900/1280px 截图验收通过。
- 页面没有搜索/分页之外的工具按钮。
- invalid book 不影响其他书。

### Slice 3：拟物书体、动画与导航

产出：

- CSS 3D book faces/material tokens。
- AnimationDriver + WAAPI FLIP implementation。
- 抽出、居中、封面展开、Markdown 交叉转场。
- keyboard/touch/reduced-motion/cancel/dispose。

退出条件：

- 动画 320–450ms 内完成并打开 entry。
- Escape/view close/navigation failure 不留下 overlay。
- 自动化覆盖 Enter/Space、触控、reduced-motion。
- 真实 Obsidian 中历史返回正常。

### Slice 4：移动端、性能与发布质量

产出：

- iOS/Android 能力降级与 HAT 记录。
- 100-book fixture performance run。
- event/observer/DOM lifecycle leak 检查。
- README、安装说明、versions.json、release checklist。

退出条件：

- 达到 [003 性能预算](003-plugin-architecture.md#13-性能预算)，或对超标项有证据化豁免。
- 无 Node/Electron runtime import。
- 桌面 + 至少一个移动平台完成手工验收。

### Slice 5：显式 manifest 迁移（P1）

产出：

- “预览 manifest”诊断页面。
- “生成 manifest”命令；写入前展示目标路径与内容。
- 已存在 manifest 时默认不覆盖；刷新走结构化 diff 与确认。

退出条件：

- 默认浏览始终只读。
- 生成内容能通过同一 canonical schema/runtime validator。
- 对硬件 `reader/` 等歧义要求用户选择，不盲猜。

### Conditional Slice：Three.js spike

只有用户把真实 page curl/PBR 定为硬验收，或 Slice 3 原型被明确否决时启动。

spike 先回答：

- CSS 3D 具体失败在哪个可观察验收项？
- WebGL overlay 能否在目标移动设备稳定运行？
- bundle、context loss、GPU 资源与 accessibility 双轨成本是多少？
- 改善是否足以抵偿复杂度？

spike 不直接合入主线；必须形成 go/no-go 记录。

## 3. 测试矩阵

| 维度 | 必测值 |
| --- | --- |
| 入口 | `.library`、folder menu、command、workspace restore |
| 数据 | valid manifest、invalid JSON、invalid schema、virtual manifest、empty root |
| 路径 | 中文、空格、括号、缺文件、`../`、绝对路径、反斜杠 |
| 章节 | integer、`05A`、`4.5`、appendix、nested part |
| 封面 | local valid、missing、unsupported、programmatic fallback |
| 容器 | 360、600、900、1280px；运行时 resize |
| 输入 | mouse、fine-pointer hover、touch、Tab、Enter、Space、Escape |
| 动效 | system/full/reduced、cancel、view close、rapid double activation |
| Vault events | create、modify、delete、rename、folder rename |
| 平台 | macOS desktop、至少一个 iOS/Android 环境 |
| 主题 | Obsidian light/dark，至少一个高对比检查 |

## 4. 真实书库验收场景

P0 不向 `outputs/books/` 写 `index.library` 或 manifest。通过 folder menu 打开：

- 必须出现 5 本书。
- 书名取 index H1，而不是机械目录名。
- 硬件书不重复加入 `reader/` 3 篇。
- 可观测白皮书无 frontmatter 仍能生成 reading order。
- 现有横向章节图不被强裁成封面。
- 点击任意书默认打开该书 `index.md`；迁移 manifest 后按其 `entry`。

## 5. 风险与控制

| 风险 | 影响 | 控制 |
| --- | --- | --- |
| 文件夹单击无公开 API | 升级/主题/移动端易坏 | 不实现；用右键与命令 |
| manifest 与 virtual inference 冲突 | 展示结果不可预测 | manifest 存在即权威；无效时显式报错 |
| 高拟物导致不可访问 | 键盘/读屏不可用 | semantic DOM 为真相源，视觉层 aria-hidden |
| 动画在小 pane 越界 | 遮挡 Obsidian UI | overlay clip 在 view container，按 leaf 测量 |
| resize 改变分页 | 用户迷失 | anchor book 重新定位 |
| 移动端掉帧 | 交互变慢 | CSS driver、reduced motion、限制当前页 DOM |
| Three 过早进入 | bundle/GPU/lifecycle 膨胀 | conditional spike gate |
| 当前无专用封面 | 视觉不一致 | 稳定程序化封面；后续独立生成 2:3 资产 |

## 6. v1 历史产品决策（已由验收推翻）

只需要确认一项：

> v1 是否要求真实弯曲翻页或 PBR 动态光照？

v1 曾推荐“不要求”。真实验收已经明确 CSS 3D 不够真实，因此 Three.js/PBR 不再是待选项；当前唯一决策改为是否接受 005 规定的 6–12MB 自包含运行时预算。

除此之外，入口、协议、兼容、响应式和只读边界均可直接进入实现。

## 7. 下一步执行入口

用户确认上述默认后，实施任务应从 Slice 0 开始，并在每个 slice 保留：

- 原始规格链接。
- 变更文件清单。
- 测试命令与结果。
- 截图/HAT 证据。
- 未决风险与下一 slice 入口。

不建议一次性实现全部 slices；Slice 1 和 Slice 2 应先形成可运行书库，再进入材质和动效精修。

## 8. Source Manifest

### Sources

- [规格索引的 Source Manifest](README.md#source-manifest)。
- [001 产品与交互规格](001-product-and-ux-spec.md)。
- [002 协议](002-library-and-book-protocol.md)。
- [003 架构](003-plugin-architecture.md)。

### Produced artifacts

- 5 个主线 vertical slices、1 个 conditional Three spike、测试矩阵与风险控制表。

### Key decisions

- 先协议/发现/可运行视图，后材质/动效；迁移写操作属于 P1。

### Verification evidence

- 每个 slice 都定义了可运行退出条件；真实书库有明确 5 本/107 篇兼容断言。

### Open questions / risks

- 用户对 Three.js 验收门的最终选择。
