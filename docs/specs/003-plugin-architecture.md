# 003：插件技术架构

状态：`v1 implementation record; visual architecture superseded by 005`

> 2026-07-17 v2 修订：本文件继续记录 Obsidian、catalog、路径、view 与导航架构；第 1、2、3、8、9、10、12、13、15 节中的 CSS 3D/WAAPI/conditional Three 结论被真实视觉验收否决。新渲染、资产、动效、性能和测试合同见 [005 PBR 极致拟物视觉重构](005-pbr-visual-redesign-v2.md)。

## 1. v1 历史架构结论（已否决）

v1 曾采用：

```text
Obsidian public API
  + TypeScript
  + Preact semantic DOM
  + scoped CSS / CSS 3D
  + native Web Animations API
  + JSON Schema runtime validation
```

这一结论已被真实视觉验收推翻：CSS 原型未满足 PBR/shared 3D scene 的硬验收，Three.js 启用门已经触发。当前方案见 [005](005-pbr-visual-redesign-v2.md)。

## 2. v1 为什么没有采用全 WebGL（历史记录）

- 搜索、分页、书名、键盘焦点和错误信息天然属于 DOM。
- canvas 中的对象不会自动成为可访问语义节点，仍需维护等价 DOM。
- Obsidian 移动端性能、WebGL2 能力与 context 生命周期不可视为恒定。
- Three.js geometry/material/texture/renderer 需要显式释放。
- 社区插件发布以 `main.js`、`manifest.json`、`styles.css` 为核心，不能假定任意额外 lazy chunks 一定被安装。
- 当前动效只有单书抽出与铰链展开，CSS 3D 足够且更容易自动化验收。

## 3. 技术栈

| 层 | 选择 | 说明 |
| --- | --- | --- |
| 插件 | TypeScript + Obsidian API | 使用官方 sample plugin/esbuild 结构 |
| UI | Preact | 小体积、组件状态清晰；输出仍是语义 DOM |
| 样式 | 单一 namespaced `styles.css` | 根类 `.tactile-library`；优先 Obsidian CSS variables |
| 3D | CSS transforms | book front/spine/page block 由 4–6 个 DOM face 构成 |
| 动画 | WAAPI | 一次性 FLIP sequence；通过 driver 注入测试替身 |
| 协议 | JSON Schema 2020-12 + runtime semantic checks | schema 形状与路径/存在性/唯一性分层验证 |
| 单测 | Vitest | parser、path policy、排序、搜索、分页、状态机 |
| UI harness | Playwright | 多容器宽度、键盘、reduced motion、截图 |
| Obsidian HAT | 独立测试 vault | 桌面与至少一个移动平台；不在主 vault 直接开发 |

如果 Preact 在首个 vertical slice 中没有明显降低复杂度，可退回原生 DOM；协议、catalog 和 animation driver 不依赖 UI 框架。

## 4. 模块边界

```text
src/
  main.ts
  commands/
    open-library.ts
  views/
    library-file-view.ts
    library-folder-view.ts
    mount-library-app.ts
  catalog/
    library-config.ts
    book-manifest.ts
    discovery.ts
    virtual-manifest.ts
    catalog-store.ts
    issues.ts
  platform/
    vault-path.ts
    vault-events.ts
    cover-resource.ts
  ui/
    library-app.tsx
    search.tsx
    shelf.tsx
    book.tsx
    pagination.tsx
    diagnostics.tsx
  motion/
    animation-driver.ts
    css-waapi-driver.ts
    motion-policy.ts
  styles/
    tokens.css
    library.css
    book.css
tests/
  fixtures/
  unit/
  browser/
```

避免在 `main.ts` 堆实现；它只注册 view、extension、commands、settings 和生命周期事件。

## 5. Obsidian 集成

### 5.1 View types

两个公开入口共享 `CatalogController` 与同一 Preact app：

```ts
const LIBRARY_FILE_VIEW = "tactile-library-file";
const LIBRARY_FOLDER_VIEW = "tactile-library-folder";
```

- `LibraryFileView extends FileView`：由 `.library` 文件打开，父目录和 JSON 内容决定 root/config。
- `LibraryFolderView extends ItemView`：由 folder context menu/command 打开，view state 是 `{ rootPath }`。

注册：

```ts
this.registerView(LIBRARY_FILE_VIEW, leaf => new LibraryFileView(leaf, services));
this.registerExtensions(["library"], LIBRARY_FILE_VIEW);
this.registerView(LIBRARY_FOLDER_VIEW, leaf => new LibraryFolderView(leaf, services));
```

不访问未公开的 `FileExplorer` 实例，不监听内部 DOM selector。

### 5.2 文件夹菜单与命令

监听 workspace `file-menu`，仅当 `file instanceof TFolder` 时增加菜单项。命令使用 `leaf.setViewState()` 打开 folder view，并 `workspace.revealLeaf()`。

### 5.3 导航

Catalog 在渲染前把 entry 解析为 `TFile`。动画结束后：

```ts
await app.workspace.openLinkText(entryPath, librarySourcePath, newLeaf);
```

或对明确 leaf 使用 `leaf.openFile(entryFile)`。不要构造 `obsidian://` 或 file URI。

## 6. 数据流

```mermaid
flowchart TD
    E[.library / folder view state] --> C[Library config parser]
    C --> D[Direct-child discovery]
    D --> M[manifest parser]
    D --> V[virtual manifest adapter]
    M --> S[semantic/path validator]
    V --> S
    S --> K[Catalog store]
    K --> U[Preact semantic UI]
    U --> A[Animation driver]
    A --> N[Obsidian Markdown navigation]
    W[Vault create/modify/delete/rename] --> R[Filtered debounced refresh]
    R --> D
```

## 7. Catalog 扫描与刷新

### 初次扫描

1. `vault.getFolderByPath(rootPath)`。
2. 遍历 `root.children` 中的 `TFolder`，不全 vault scan。
3. 对每个 child 精确查 `<child>/manifest.json`；无 manifest 时精确查 `<child>/index.md`。
4. 文本使用 `vault.cachedRead()`。
5. 解析工作延迟到 view 可见；plugin `onload()` 不扫描书库。

### 增量刷新

- 在 `workspace.onLayoutReady()` 后注册 Vault `create/modify/delete/rename`。
- 只处理 active library roots 下的相关路径。
- 120ms trailing debounce，同一 book folder 合并为一次 refresh。
- manifest/index/cover/chapter 变化只刷新受影响 book；root child rename 再做目录级 reconcile。
- 所有 handler 用 `registerEvent()` 管理，不保留卸载后的引用。

v1 只做内存 cache，key 是 path + mtime/size；不维护额外磁盘索引。100 本书量级不值得引入复杂数据库。

## 8. 渲染结构

每本书的语义与视觉分层：

```text
li.book-slot                 # grid/layout/focus anchor
  button.book-action         # 唯一交互语义
    span.book-visual         # perspective wrapper, aria-hidden
      span.book-body         # preserve-3d
        img.book-front
        span.book-spine
        span.book-pages
    span.book-title          # readable label
```

注意 `transform-style: preserve-3d` 的 flattening：opacity、filter、overflow/clip 与 containment 放在外层 wrapper，不放在 `.book-body`。

书架横梁可用伪元素、渐变和一张轻量纹理；材质不能牺牲对比度。封面图片 lazy load/decode；当前页外不加载完整图片。

## 9. AnimationDriver

```ts
interface AnimationDriver {
  openBook(input: OpenBookMotionInput): Promise<"completed" | "cancelled">;
  cancel(reason: string): void;
  dispose(): void;
}
```

- production：`CssWaapiDriver`。
- unit test：`ImmediateAnimationDriver`。
- future conditional：`ThreeBookOverlayDriver`，不得改变 UI/导航合同。

所有动画只改 transform/opacity。使用 overlay clone 做 FLIP，避免逐帧更改 `width/top/left`。view `onClose()`、leaf change、Escape 和 navigation failure 都必须调用 cancel/dispose。

## 10. 响应式实现

- Library root 设置 `container-type: inline-size`。
- container query 写入 `--library-columns: 2/3/4/6`。
- `ResizeObserver` 读取布局 profile，而不是每帧测量所有 book。
- 只有列数跨 profile 时才重算分页。
- hover 只对 fine pointer；触屏不依赖 hover。
- Obsidian theme changes 通过 CSS variables 自然响应，不在 JS 写死整套颜色。

## 11. 生命周期与移动端

- `manifest.json` 设置 `isDesktopOnly: false`。
- 运行时代码不 import `fs`、`path`、`electron`；不 cast 到 `FileSystemAdapter`。
- 所有 user path 先 `normalizePath()`。
- 图片使用 `vault.getResourcePath()`。
- view hidden/closed 时停止正在执行的动画、断开 ResizeObserver、unmount Preact。
- 不依赖 popout；如果桌面 popout 存在，仍按该 leaf 的容器尺寸布局。

## 12. Three.js 启用门（已触发）

2026-07-17 的真实 Obsidian 截图已同时证明 PBR、共享相机/遮挡和连续空间对象是硬验收条件，因此下述条件已满足；实际 v2 边界以 [005](005-pbr-visual-redesign-v2.md) 为准。

只有原型评审明确要求以下至少一项，才建立 spike：

- 真实 page curl / 网格形变。
- PBR 材质、动态光源或反射是核心验收条件。
- 多个对象必须共享真实相机、遮挡和景深。

即使启用：

- 仅选中书的临时 overlay 使用一个 renderer/context。
- DOM 仍保留完整语义与 fallback。
- WebGL 不可用/context lost/reduced motion 立即回退 CSS driver。
- idle 时不运行 render loop。
- dispose renderer、geometry、material、texture；测试 context loss/restore。
- DPR cap：desktop `≤2`，mobile/coarse pointer `≤1.5`。
- 不在未证明需要前加入 GSAP/物理引擎。

## 13. 性能预算

以下是项目预算，不是 Obsidian 官方 SLA：

| 指标 | 预算 |
| --- | --- |
| 不含 Three 的 minified `main.js` | `≤150KB` |
| plugin `onload` p95 | desktop `≤20ms`；mobile `≤50ms` |
| 100 本 warm catalog 首屏可交互 | desktop `≤200ms`；mobile `≤400ms` |
| 当前页完整 book DOM | `≤18`（默认 6×3）；窄屏更少 |
| 封面建议 | `≤512×768`、单张 `≤150KB` |
| 动画总时长 | `320–450ms` |
| 动画帧预算 | desktop p95 `≤16.7ms`；mobile p95 `≤33.3ms` |

性能测试必须覆盖重复打开/关闭 view，确认 event、observer、overlay 与图片引用不持续增长。

## 14. 安全与隐私

- local-only：v1 不联网、不遥测、不加载远程封面。
- 浏览与扫描不写 vault。
- manifest 文字只作为 text node。
- path containment 同时检查 library root、book root 与 vault root。
- JSON parse/schema/semantic error 都转换为 typed issue，不让异常穿透到 Obsidian 全局。
- 依赖锁文件提交；发布前审计依赖和 bundle。

## 15. 测试策略

### 纯逻辑单测

- `.library` 与 book schema 正反例。
- 中文/空格/括号路径；`../`、绝对路径和反斜杠拒绝。
- `05A`、`4.5`、appendix natural ordering。
- manifest > virtual manifest 优先级。
- 搜索、分页、resize anchor。
- motion state machine 的 complete/cancel/dispose。

### 浏览器 harness

- 360/600/900/1280px container。
- light/dark theme tokens。
- mouse/touch/keyboard。
- `prefers-reduced-motion`。
- long Chinese title、缺 cover、invalid manifest、空库。
- 截图 diff 只验证稳定 DOM/CSS，不把 GPU 像素作为唯一真相。

### Obsidian HAT

- 独立 fixture vault 安装插件。
- `.library` 双击、folder context menu、command 三入口。
- 修改/创建/删除/重命名 manifest 后刷新。
- 点击书后打开原生 Markdown，历史返回书库。
- macOS desktop 与至少一个 iOS/Android 实机或模拟器。
- 最后在真实 `outputs/books/` 只读运行，断言 5 本兼容书。

## 16. Source Manifest

### Sources

- [规格索引的 Source Manifest](README.md#source-manifest)。
- Obsidian API 与官方 plugin/mobile/load-time/deferred-view 文档。
- Three.js renderer/cleanup 官方文档与 MDN canvas/CSS/WAAPI 文档。

### Produced artifacts

- 本架构、模块边界、性能预算、测试策略与 Three 启用门。

### Key decisions

- Preact 是薄 UI 层；catalog 和 animation driver 不依赖它。
- 两种 view 共享 controller；运行时只用公开 Obsidian API。

### Verification evidence

- 官方类型定义确认 `.library` extension、custom view、folder file-menu、Vault events、resource URL 与 Markdown navigation 都有 public API。
- Three.js 当前 WebGLRenderer 只支持 WebGL2，且资源需显式 dispose；因此不作为 v1 基础依赖。

### Open questions / risks

- Preact 与 runtime schema validator 的最终 bundle 需在 Slice 0 实测；若超预算优先缩依赖，不降低协议验证。
