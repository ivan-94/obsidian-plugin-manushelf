# 007：Manushelf 生产化与市场上架规格

状态：`1.0.1 marketplace review remediation`

## 1. 产品定位与名称

名称：**Manushelf**
插件 ID：`manushelf`
Tagline：**Turn Markdown manuscripts into a tactile 3D library.**

Manushelf 是 Obsidian 中面向长篇 Markdown 内容的拟物书库。核心差异不是通用文件浏览，而是离线、可恢复、具空间连续性的 3D 选书体验，同时保留 Obsidian 原生文件作为唯一内容真相源。

首发边界：

- 创建、打开、编辑 `.library`。
- 自动发现每本书的 `index.md` 或直属 Markdown 自然排序第一项，并自动发现 `cover.*`。
- 搜索、分页、响应式 3D 书架、打开/恢复动画。
- 浅色/深色、reduced motion、质量档位与无 WebGL 列表 fallback。
- 提供预填式图书信息编辑器，可选覆盖书名、描述、封面和入口；不提供章节或作者编辑器，任何元数据都不是使用前置条件。

## 2. 端到端用户流程

```text
右键书库目录
  → 在此创建书库
  → 打开 index.library
  → 自动发现 */index.md 或直属首个 Markdown，以及 cover.*
  → 点击图书并等待动画完成
  → 打开入口 Markdown
```

需要调整自动结果时，右键图书目录选择 **编辑图书信息**。界面以自动发现结果预填，可覆盖书名、描述、封面或入口；插件只把偏离自动结果的字段写入最小 `manifest.json`，恢复自动时删除对应覆盖。

所有主书架工具都保持在紧凑 header：搜索、上一页、页码、下一页。创建与管理动作使用 Obsidian 的 command palette、文件/目录菜单和 view actions。

## 3. 设置页

| 设置 | 选项 | 默认 |
| --- | --- | --- |
| Color theme | system / Obsidian / light / dark | system |
| Rendering quality | auto / battery / balanced / high | auto |
| Renderer | automatic 3D / accessible list | automatic 3D |
| Motion | system / reduced / full | system |
| Open entry | current tab / new tab | current tab |

设置有版本号并经过 normalization；旧值或无效值安全回退。修改设置会刷新已打开书库，不卸载或重建 leaf。

## 4. 视觉、动效与可靠性合同

- 可见书架、书体、纸页、阴影和材质由 Three.js、GLB、PBR map 与 HDR 环境承担；CSS 只负责布局、表单和无障碍控制，不手绘模拟材质。
- 同一本书的 Object3D 完成抽出、转正、开封，再导航；导航由 scene 完成 promise 驱动，不使用固定延迟。
- Escape 或视图释放会取消未完成选择；返回书库后场景恢复闭合、归位状态。
- 真实封面通过 Vault resource URL 加载；缺失时使用资产支持的纹理 fallback。
- 质量档控制 DPR、抗锯齿、阴影和 GPU 偏好；默认不启用 `preserveDrawingBuffer`。
- WebGL 初始化/上下文失败自动释放 scene 并切换到可操作的封面列表。
- 搜索、分页和当前页在目录刷新、设置刷新时保持。
- 监听 `.library` 修改、目录创建/修改/删除/重命名，并只刷新受影响书库。

## 5. 无障碍与响应式

- 3D canvas 是视觉层；每本书都有真实 DOM button 和可读书名。
- 键盘支持 Tab、Enter/Space、左右方向键与 Escape。
- 焦点可见，状态与错误通过 live region / diagnostics 暴露。
- reduced motion 受系统或显式设置控制。
- 布局以 Obsidian leaf 容器而非屏幕宽度为基准，覆盖 2/3/4/6 列和 1–3 行。
- 深色模式同时调整外围背景、header、文字、列表 fallback、scene 背景、书架木材和灯光，不只反转 input。

## 6. 数据、安全与隐私

- 仅通过 Obsidian 公共 Vault/Workspace API 访问 active vault。
- 无账号、遥测、分析、广告、支付、远程封面搜索、自更新或运行时网络请求。
- 不执行 vault 内容，不注入未清洗 HTML。
- 配置写入验证相对路径和扩展名，拒绝目录逃逸；已有 JSON 的未知字段保留。
- 错误信息不包含正文；日志不发送到外部。
- 插件卸载时释放 renderer、texture、material、geometry、event、RAF 和 object URL。

## 7. 发布工程

仓库必须包含：

- `manifest.json`、`versions.json`、`README.md`、`LICENSE`、`SECURITY.md`、`CHANGELOG.md`、`THIRD_PARTY_NOTICES.md`。
- CI：干净安装、schema 生成、类型检查、测试、生产构建、发布包校验。
- Release workflow：tag 与 manifest/package version 精确一致，产出 `main.js`、`manifest.json`、`styles.css`。
- 依赖与资产锁定版本；CC0 资产记录来源、作者、处理步骤和 checksum。
- `main.js` 是 release artifact，不作为手写源文件审查。

Community plugins 提交前：

1. 冻结候选提交并执行完整构建、测试和发布包校验。
2. 发布 GitHub `1.0.0` release，标签与 manifest 版本完全一致，附件名严格为官方三文件。
3. 登录 `community.obsidian.md` 并绑定 GitHub，在 **Plugins → New plugin** 中提交仓库 URL。
4. 自动审核要求变更时递增版本并发布新 GitHub Release，不替换已有版本附件。
5. 首次上架完成后，后续版本只通过 GitHub Release 分发，不重复提交插件。

## 8. 发布 Gate

### P0：阻断发布

- [x] `.library` 可创建、直开、编辑、重开与随外部修改刷新。
- [x] 目录可无 marker 临时打开，并可保存成 `.library`。
- [x] 自动入口为 `index.md` 或直属首个 Markdown；书名、描述、封面和入口均可通过预填 UI 覆盖并恢复自动。
- [x] 不配置、不推断章节。
- [x] 打开正文只发生在 3D 动画完成后；取消/释放不会误导航。
- [x] light/dark/system/Obsidian 主题与 compact header。
- [x] WebGL 失败时列表 fallback 可打开图书。
- [x] 路径、重复 id、坏 manifest 与单目录失败有测试。
- [x] 完整 `npm run check` 与 `npm run release:check` 通过。
- [x] 在独立测试 Vault 完成真实 Obsidian 回归，并校验 llm wiki 部署产物一致。
- [x] 兼容性与运行稳定性由用户在真实测试 Vault 验收（2026-07-18）；不再作为本轮发布阻断项。

### P1：市场提交前

- [x] 英文 README 覆盖开书交互、dark、移动窄 leaf 与预填图书编辑器。
- [x] 隐私、安全、许可证、第三方资产来源明确。
- [x] CI 与 tag release 自动化。
- [x] GitHub public repository 与 issue template。
- [x] 首个 `1.0.0` GitHub Release。
- [x] Obsidian Community plugins 条目已提交并发布审核（2026-07-18）。
- [ ] 自动审核修正：`1.0.1` 移除 `obsidianmd/no-static-styles-assignment` 阻断项。

### P2：首发后观察

- 大书库增量发现和性能数据。
- 移动端质量自动降级调优。
- 配置迁移、诊断导出与恢复能力。
- 仅在真实用户需求成立后再评估继续阅读、收藏、作者或章节编辑；不自动扩张首发范围。

## 9. Source Manifest

### Sources

- 本线程用户反馈与范围决策（2026-07-17 至 2026-07-18）。
- [002 协议](002-library-and-book-protocol.md)、[005 视觉重构](005-pbr-visual-redesign-v2.md)、[006 原型报告](006-phase-1-visual-prototype-report.md)。
- Obsidian 官方插件开发与发布文档（链接收录于规格索引）。
- [Obsidian 官方提交插件流程](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin)（2026-07-18 复核）。
- [Obsidian October 插件自检清单](https://docs.obsidian.md/oo/plugin)（2026-07-18 复核）。
- Three.js API/manual 与仓库资产 provenance。

### Key decisions

- 品牌名/插件 ID 固定为 Manushelf / `manushelf`。
- 自动入口依次为 `<book>/index.md` 与直属 Markdown 自然排序第一项；管理 UI 预填自动结果并只持久化用户覆盖。
- `.library` 是可同步、可恢复的持久入口；目录右键是无需文件的快捷入口。
- Three.js 场景承担拟物视觉，语义 DOM 保证导航、fallback 与无障碍。
- 用户确认兼容性与性能验收无阻断问题，因此发布流程跳过重复 Gate 2/3 测试，以现有验收结论进入 1.0.0 候选冻结。
- `1.0.0` 自动审核仅有一个 Error：`library-scene.ts` 直接赋值静态 cursor 样式；`1.0.1` 改用 scoped CSS class。包体积与 artifact attestations 为非阻断 warning/recommendation。
