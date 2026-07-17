# 001：产品与交互规格

状态：`Product contract retained; visual sections superseded by 005`  
依赖：[002 图书协议](002-library-and-book-protocol.md)、[003 插件架构](003-plugin-architecture.md)

> 2026-07-17 v2 修订：入口、搜索、分页、响应式语义、导航与安全合同继续有效；第 5、7、10 节中的 CSS 书架、程序化封面和 CSS 3D 动效实现由 [005 PBR 极致拟物视觉重构](005-pbr-visual-redesign-v2.md) 取代。若有冲突，以 005 为准。

## 1. 产品目标

把 Obsidian 中一组按目录组织的长篇 Markdown 书稿，变成一个“可以逛、可以拿起、可以进入阅读”的数字书库，而不是普通文件列表。

成功不等于把卡片做成立体。完整体验需要同时成立：

- 书籍身份清晰：封面、书名、描述、章节和入口来自稳定协议。
- 书架可用：搜索、分页、响应式、键盘和移动触控均能工作。
- 动画有物理连续性：书从原位置抽出、成为焦点、展开，再进入 Markdown。
- Obsidian 仍是阅读器：进入书后使用原生 Markdown view、历史和内部链接，不自造第二套正文渲染器。
- 数据安全：浏览书库默认只读，协议错误不能破坏书稿。

## 2. v1 范围

### P0 必须完成

- 打开 `index.library` 后展示其父目录或配置 `root` 下的书。
- 文件夹右键“作为书库打开”；命令面板提供同等入口。
- 读取直接子目录中的 `manifest.json`。
- 对无 manifest、但有 `index.md` 的现有书生成内存 virtual manifest。
- 浅色拟物书架、书封和书脊；页面只显示搜索与分页控件。
- 根据 leaf 容器宽度在 2/3/4/6 列之间重排。
- 点击或键盘激活一本书：抽出 → 展开 → 打开 `entry`。
- 搜索书名、作者、标签与描述；分页可前后翻页和直接选页。
- invalid manifest、缺封面、缺入口、空书库均有局部错误状态。
- 支持 system/reduced/full 动效策略，默认服从系统；系统明确请求 reduced motion 时始终优先降级。
- 桌面和移动端均不依赖 Node.js/Electron 运行时。

### P1 可延后

- 从 virtual manifest 生成或刷新真实 `manifest.json`，写入前显示 diff。
- 继续阅读：记住每本书最后打开的章节。
- 书库排序设置与多个书库预设。
- 为缺封面的书生成或导入专用 2:3 封面。
- 单书 Three.js 增强层。

### 明确不做

- 不劫持文件浏览器的文件夹单击。
- 不把搜索、分页或全部书架绘制进 WebGL canvas。
- 不在 v1 替换 Obsidian Markdown 阅读器。
- 不递归猜测 `reader/`、`assets/`、`code-examples/` 等嵌套目录的章节语义。
- 不默认修改、移动或重命名书稿。

## 3. 入口体验

### 3.1 `index.library` 主入口

用户在文件浏览器点击 `books/index.library`，Obsidian 在 leaf 中打开 Library File View。标题栏使用 `.library` 配置的 `title`；页面内部不重复显示标题或工具栏。

默认 `root` 是 `.library` 文件所在目录。配置中的 `root` 只用于显式指向另一个 vault 内目录。

### 3.2 文件夹快捷入口

用户右键任意 `TFolder`，选择“作为书库打开”。插件打开 Folder Library View，并把 `{rootPath}` 保存在 view state 中，不创建文件。

### 3.3 命令入口

命令“打开书库目录”优先使用文件浏览器当前选择的目录；没有目录上下文时显示 vault 目录选择器。

## 4. 核心用户流

```mermaid
flowchart LR
    A[打开 .library 或书库目录] --> B[扫描直接子目录]
    B --> C[解析 manifest 或生成 virtual manifest]
    C --> D[展示响应式书架]
    D --> E[搜索或分页]
    D --> F[激活一本书]
    F --> G[抽出]
    G --> H[封面展开]
    H --> I[打开 entry Markdown]
    I --> J[Obsidian 原生阅读与历史返回]
```

## 5. 书架布局

响应依据是 Library View 的 inline size，而不是 `window.innerWidth`。

| 容器宽度 | 列数 | 默认每页行数 | 默认每页书数 | 说明 |
| ---: | ---: | ---: | ---: | --- |
| `< 480px` | 2 | 3 | 6 | 手机、窄 split pane |
| `480–719px` | 3 | 3 | 9 | 宽手机、小 pane |
| `720–1023px` | 4 | 3 | 12 | 平板、常规 split pane |
| `≥ 1024px` | 6 | 3 | 18 | 桌面主 pane；超宽仍限制 6 列 |

规则：

- 使用 CSS container queries 设置列数；`ResizeObserver` 只负责把列数变化同步给分页模型。
- resize 后以原页面第一本书作为 anchor 重新计算页码，避免突然跳到完全不同的内容。
- 封面比例默认 `2:3`，书名最多两行；完整标题进入 `aria-label` 与 tooltip。
- 书架横梁是布局装饰，不参与 tab 顺序。
- 当前页以外的书不挂载完整 3D faces；避免隐藏页持续占用 DOM/GPU。

## 6. 搜索与分页

### 搜索

- 唯一顶部控件，placeholder：`搜索图书`。
- 匹配字段：`title`、`subtitle`、`authors`、`tags`、`description`。
- Unicode 大小写与空白归一化；v1 不引入全文索引。
- 输入后立即过滤并回到第一页；结果数通过 `aria-live="polite"` 宣布。
- 清空搜索后回到搜索前的 anchor book。

### 分页

- 唯一底部控件组：上一页、页码指示、下一页。
- 页数不多于 7 时显示全部页码；更多时显示当前页邻域与省略号。
- 到达首尾时相应按钮 disabled，不循环翻页。
- 页面尺寸随容器列数变化，但始终保持 3 行；计算方式见第 5 节。

## 7. 选书动画

视觉关键帧见 [book-open-interaction-storyboard.png](assets/book-open-interaction-storyboard.png)。

### 默认 full/system 动效

| 阶段 | 建议时长 | 视觉行为 | 约束 |
| --- | ---: | --- | --- |
| `extracting` | 120–150ms | 书向前 `translateZ`、上移 6–10px、阴影增强 | 只动 transform/opacity |
| `centering` | 120–160ms | overlay clone 使用 FLIP 移到 leaf 中心并轻微转正 | 原位置保留占位，避免 reflow |
| `opening` | 160–220ms | 前封面绕左侧书脊旋转约 100–110°，露出纸页 | CSS 3D 铰链，不做真实纸张弯曲 |
| `navigating` | 60–100ms | 纸页与 Markdown view 交叉淡入 | 完成后调用 Obsidian 导航 API |

总时长目标：`320–450ms`。动画期间再次激活同一本书不重复排队；Escape 取消并把焦点还给原书。

### reduced motion

- 禁用视差、旋转、大幅 scale 与位移。
- 用 `0–100ms` 淡入，或直接导航。
- 导航语义和 full 动效完全一致。
- 即使插件设置为 `full`，操作系统的 reduced-motion 仍然优先；用户必须先在系统侧取消该偏好才恢复完整运动。

### 状态机

```text
idle -> focused -> extracting -> centering -> opening -> navigating
                         \-> cancelled -> idle
```

视图关闭、leaf 被替换、入口文件被删除或 animation driver 抛错时，必须进入 `cancelled` 并清理 overlay。

## 8. 打开图书

- 默认打开 manifest 的 `entry`。
- 普通激活在当前 leaf 打开；实现应保留 Obsidian 对 modifier click / 新 leaf 的惯例。
- 路径已在扫描阶段解析为 `TFile`；动画开始前再次确认目标存在。
- 导航使用 `workspace.openLinkText()` 或当前 `WorkspaceLeaf.openFile()`，不直接拼接 URI。
- P1 “继续阅读”只能改变目标 Markdown，不能改写 manifest。

## 9. 无障碍与输入

- 书架使用 `<ul>`，每本书是 `<li>` 内的原生 `<button>` 或 `<a>`；不滥用 `role="grid"`。
- Tab 顺序只包含搜索、可见书籍和分页。
- Enter/Space 激活书；Escape 取消正在进行的选书动画。
- 焦点环放在不参与 transform 的外层 wrapper，始终可见。
- hover 动效仅在 `(hover: hover) and (pointer: fine)` 开启；触屏使用 press/focus 状态。
- 封面图是装饰时 `alt=""`；书的可访问名称来自 title/subtitle。
- 搜索结果、协议错误和空状态使用语义文本，不能只靠颜色或材质表达。

## 10. 状态与错误

| 状态 | 行为 |
| --- | --- |
| 首次加载 | 先渲染书架骨架，扫描完成后一次替换；不显示无限循环动画 |
| 空书库 | 显示“未发现图书”，说明 manifest 与兼容模式条件 |
| 单本 manifest 无效 | 该位置显示诊断书卡；其他书继续可用 |
| cover 缺失 | 使用由书名和 id 稳定生成的程序化封面 |
| entry/章节缺失 | 禁止进入并显示具体相对路径错误 |
| `.library` JSON 无效 | 整页诊断，提供文件路径和 JSON pointer；不写回文件 |
| 文件在浏览中变更 | 120ms debounce 后局部刷新；不打断另一书的导航动画 |

## 11. P0 验收标准

1. 在真实 `outputs/books/` 上，无 manifest 时展示恰好 5 本书。
2. 搜索“可观测”只保留对应书；清空后恢复原 anchor。
3. 360/600/900/1280px leaf 容器分别截图，无横向溢出、遮挡或不可达控件。
4. 页面主要控件只有搜索与分页；书本自身是内容交互对象。
5. 鼠标、触摸、键盘均能打开一本书的 entry。
6. reduced-motion 下没有旋转/缩放大幅运动，仍能导航。
7. 一本书 manifest 错误不会让整个书库空白。
8. 点击书后在 450ms 内完成导航；动画取消后无 orphan overlay。

## 12. Source Manifest

### Sources

- [规格索引的 Source Manifest](README.md#source-manifest)。
- 用户确认的响应式视觉稿：[responsive-library-reference.png](assets/responsive-library-reference.png)。
- 本轮生成的动效状态稿：[book-open-interaction-storyboard.png](assets/book-open-interaction-storyboard.png)。
- WAI-ARIA button pattern：https://www.w3.org/WAI/ARIA/apg/patterns/button/
- MDN pointer/hover media features：https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/pointer

### Produced artifacts

- 本产品与交互规格；P0/P1/非目标、响应矩阵、动效状态机与验收标准。

### Key decisions

- 动画完成后进入 Obsidian 原生 Markdown view，不自行渲染整本书。
- 页面尺寸由列数 × 3 行计算；resize 用 anchor book 保持上下文。

### Verification evidence

- 两张视觉稿已生成并复制到规格目录；关键帧覆盖在架、抽出、展开、进入阅读四态。

### Open questions / risks

- 是否把真实弯曲翻页/PBR 设为 v1 硬验收项；默认否。
