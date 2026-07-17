# 005：PBR 极致拟物视觉重构 v2

状态：`Phase 1 implemented; awaiting static visual acceptance`
日期：2026-07-17  
取代范围：[001](001-product-and-ux-spec.md) 的视觉/动效实现、[003](003-plugin-architecture.md) 的 DOM/CSS 3D 架构、[004](004-delivery-plan.md) 的 Slice 3 与 Conditional Three.js spike。

## 1. 结论先行

v1 的失败不是配色问题，而是渲染媒介不具备目标能力。拟物感来自几何体、真实尺度、表面微结构、光照、遮挡、接触阴影和连续运动之间的一致性；CSS 渐变、伪元素和 DOM clone 无法同时满足这些条件。

v2 采用以下硬路线：

```text
Obsidian catalog / navigation
        ↓
Preact DOM control plane（搜索、分页、诊断、无障碍）
        ↓
Three.js shared 3D scene
        ↓
Blender-authored GLB geometry + PBR texture sets + HDR environment
        ↓
同一个 Book Object3D 完成在架、抽出、转正、打开和退场
```

CSS 只允许承担 canvas 尺寸、普通控件布局、焦点环和语义 fallback；书架、书、纸张、阴影、材质和选书动画不得再由 CSS 绘制。

v2 不追求“照片一样复杂”，而追求 premium editorial realism：材质与光照真实，形体和构图克制，像经过艺术指导的 iBooks，而不是游戏场景或廉价 3D 展厅。

## 2. v1 视觉验收失败

真实 Obsidian 验收截图：

![v1 视觉验收失败](assets/v1-acceptance-failure-2026-07-17.png)

### 2.1 可执行差异

| 优先级 | 观察 | 破坏的规律 | v2 修正 |
| --- | --- | --- | --- |
| P0 | 每本书后方出现深色圆角矩形 | 视觉对象泄漏出 DOM/button 容器，书不再像独立实体 | 可见书体只存在于 WebGL；DOM 语义层不可见且不参与材质合成 |
| P0 | 木板是大面积均匀米色和重复条纹 | 没有木纹方向、法线、粗糙度变化与受光关系 | UV 展开的 shelf GLB + wood baseColor/normal/roughness/AO |
| P0 | 书封像平面色块，书页像白色锯齿 | 没有封面厚度、包边、纸张层次和接触遮挡 | hardcover GLB、独立 cover/spine/page block、PBR cloth/paper 材质 |
| P0 | hover/click 后像一张卡片被放大 | 动画对象不是原来的物体；空间连续性被 DOM clone 打断 | 同一 `Object3D` 保持 world transform，重挂到 focus layer 后继续运动 |
| P1 | 5 本书占据巨大的等分槽位，空架比例失衡 | 构图按 grid 平分，而不是按真实书宽和视觉重心排列 | 基于模型尺寸的物理排布；稀疏行整体居中并保留自然小间隙 |
| P1 | 封面只有统一边框、圆与 UI 字体 | 所有书没有独立身份和出版物气质 | 真实 2:3 cover texture；当前 5 本必须各有专用封面资产 |
| P1 | 阴影是固定黑块，和光源无关 | 缺少接触阴影、环境遮蔽和距离衰减 | renderer shadow + baked AO；高质量档可增加 GTAO |
| P1 | 滚动条和 Obsidian 底部状态干扰沉浸 | 没有把 scene viewport 与宿主 chrome 当成一个构图问题 | canvas 严格裁剪在 leaf content；分页固定但不遮挡 scene safe area |
| P1 | 动画节奏快而机械，打开后画面突变 | 缺少抓取、重量、惯性、停顿和视觉接管 | 650–850ms 重叠时间线；位置用曲线，旋转用 quaternion，封面用骨骼 clip |

### 2.2 v1 中保留的资产

以下能力继续复用，不重写：

- `.library` / folder menu / command 三入口。
- manifest、virtual manifest、路径安全和真实 5 本/107 章兼容。
- 搜索、分页、anchor resize、Vault 事件刷新。
- Obsidian 原生 Markdown 导航。
- reduced-motion、诊断模型和只读边界。

被替换的是 visible shelf、visible book、程序化 CSS 封面和 `CssWaapiDriver`。

## 3. 不可妥协的视觉纪律

### 3.1 禁止项

- 禁止用 CSS gradient、noise data URI、box-shadow 或伪元素模拟木材、布面、皮革、纸页和接触阴影。
- 禁止用 DOM faces + `transform-style: preserve-3d` 组成可见书体。
- 禁止点击时克隆 DOM 书卡并放大。
- 禁止把纯色渐变“程序化封面”作为真实书库的验收结果。
- 禁止把缺乏法线/粗糙度/AO 的单张木纹图铺满书架。
- 禁止用 bloom、强景深、镜头耀斑掩盖低质量模型或材质。
- 禁止在响应式布局中非等比拉伸 shelf/book 模型。

### 3.2 允许项

- CSS 设置 canvas 的 `width/height/display`。
- CSS 布局搜索、分页、加载、错误和读屏文本。
- CSS 绘制普通 focus ring、press 状态和 Obsidian 主题兼容控件；这些不冒充物理材质。
- WebGL 不可用时显示真实封面图片列表；fallback 不伪装成 3D 书架。
- CanvasTexture 用于把真实 cover image 与书名排版合成为纹理；不用于伪造木纹或纸张微表面。

## 4. 目标场景

### 4.1 空间与构图

- 一个共享 PerspectiveCamera，不为每本书创建独立 canvas。
- 书架有真实深度：背板、层板、前缘、侧框分别建模并共享 UV/material。
- 书封高度约占单层净高的 72–80%，避免当前“小卡片贴在巨架上”。
- 书按实际宽度排布，gap 保持在书宽的 4–10%；稀疏行作为整体居中。
- 当前 5 本在桌面上占第一层约 65–78% 可用宽度；第二、三层仍显示真实空架，但不出现人为 grid slot。
- 桌面最多 6 本/层，平板 4 本/层，宽手机 3 本/层，窄屏 2 本/层；变化通过相机 framing 与目标位置完成，不缩放纹理。

### 4.2 艺术方向

- 木材：浅橡木/白蜡木，低饱和，细纹理，roughness 高，不做橙黄塑料感。
- 纸张：暖白、微纤维 normal、page-edge 层次；禁止纯白发光。
- 布面：可见但克制的织物 normal，roughness 0.65–0.85。
- 皮革：只用于少数书；微弱 clearcoat/specular，不做镜面塑料。
- 金属压印：可选极少量金色 foil，避免所有封面统一金框。
- 光线：左上方大面积软 key light + HDR environment + 很弱的暖 bounce；材质由受光关系呈现，不由描边说明。
- 色调：ACES tone mapping、sRGB 输出；高光不得剪成纯白，暗部仍保留木纹和书脊层次。

## 5. 3D 资产合同

### 5.1 Shelf GLB

`shelf-oak-v1.glb` 至少包含：

```text
ShelfRoot
  BackPanel
  SideLeft
  SideRight
  Shelf_0
  Shelf_1
  Shelf_2
  FrontTrim_0..2
```

要求：

- 真实公制比例，应用 transform 后导出。
- UV 不重叠；木纹沿真实板材方向。
- bevel 进入几何体或 baked normal，不能靠 CSS border。
- 第二套 lightmap/AO UV 可选；第一版至少提供 baked AO。
- 材质槽不超过 3 个，避免 draw call 膨胀。

### 5.2 Book GLB

至少提供 `hardcover-cloth-v1.glb` 和 `paperback-v1.glb`：

```text
BookRoot
  Spine
  PageBlock
  PageEdgeTop
  CoverFrontPivot
    CoverFront
  CoverBack
  PageFan_0..N          # 少量可动画页，不是逐页正文
  Rig / animation clips
    cover_open
    pages_fan
```

要求：

- 封面、书脊、纸块使用独立 material slot。
- 前封面 pivot 精确位于书脊铰链。
- 书宽/厚度允许非等比参数变化，但不破坏封面 UV。
- 动画由 Blender action/NLA 导出为 glTF clips；Three.js `AnimationMixer` 播放。
- 不模拟整本 300 页；只用 page block + 4–8 张 page fan 表达层次。

### 5.3 PBR 纹理集合

每个实体材质必须是协调的一组纹理，而不是互不相关的图片：

- `baseColor`
- `normal`
- `roughness`
- `ambientOcclusion`
- `metallic`（仅 foil/metal，木材、布和纸固定为非金属）

master 资产可使用 4K/8K；runtime 依据质量档压缩到 512/1K/2K。来源优先使用可追溯的 CC0 扫描材质；每个下载项仍登记到 `assets-source/provenance/source-manifest.json`。

### 5.4 材质获取与筛选流程

材质不靠 CSS 画，也不让生成模型猜一套彼此不一致的 PBR 图。首版采用以下来源分工：

| 资产 | 获取方式 | 约束 |
| --- | --- | --- |
| shelf / book 几何与动画 | 在 Blender 自制 | 保证真实尺度、UV、pivot、书封铰链和动画 clip 完全可控；不下载通用书架/图书模型拼装 |
| 木材、布面、皮革、纸张扫描材质 | [Poly Haven](https://polyhaven.com/) 为主，[ambientCG](https://ambientcg.com/) 为备选 | 只接受 CC0、可下载完整 PBR map set、可记录具体资产页与作者的素材 |
| HDR 环境光 | Poly Haven 的低反差 studio HDRI | 只保留一套暖中性环境，候选如 `wooden_studio_04` / `brown_photostudio_07`，以实机 lookdev 结果决定，不按缩略图直接选定 |
| 封面主视觉 | `imagegen` 生成原创无文字插画 | 只生成 base-color artwork；中文标题由确定性排版叠加，不生成 normal/roughness/AO |
| 金属压印、页边与轻微磨损 | Blender 中制作 mask、烘焙或从同一套扫描材质派生 | 必须和基础材质 UV 对齐；禁止用无关图片随机混合 |

首批只收下列最小材质集：

- 1 套浅橡木或白蜡木，用于整个书架。
- 2 套低饱和布面，用颜色参数产生书籍差异，不复制多套近似纹理。
- 1 套克制的细纹皮革，只供少数精装书。
- 1 套暖白纸张和与之匹配的 page-edge 表现。
- 1 个 foil mask/material preset。
- 1 个暖中性、低反差 studio HDRI。

处理管线：

1. 下载 4K/8K master 到 `assets-source/materials/` 或 `assets-source/environment/`，它们不进入发布包。
2. 记录资产 ID、原始页面 URL、作者、CC0 许可证页面、获取日期、原始 SHA-256、处理步骤和导出文件 SHA-256。
3. 在 Blender 的中性 HDR lookdev 场景检查尺度、纹理方向、tiling、UV 拉伸、重复花纹和过度橙黄；失败资产直接淘汰。
4. 统一色彩空间：baseColor 为 sRGB；normal、roughness、AO、metallic 为线性数据；normal 方向在导出前验证。
5. 按 glTF metallic-roughness 约定合并通道，烘焙必要 AO，并为 desktop/mobile 导出 1K/2K 与 512/1K 变体。
6. 第一轮使用 GLB 内嵌 WebP/AVIF，暂不引入 KTX2/WASM；视觉通过后再以 GPU 内存和解码耗时决定是否升级。

`assets-source/provenance/source-manifest.json` 至少记录：

```json
{
  "id": "shelf-oak-v1",
  "source": "poly-haven-or-ambientcg-asset-url",
  "author": "source author",
  "license": "CC0-1.0",
  "licenseUrl": "official-license-url",
  "retrievedAt": "2026-07-17",
  "sourceSha256": "...",
  "transform": ["crop", "neutral-grade", "orm-pack", "resize-2048"],
  "outputs": [{ "path": "...", "sha256": "..." }]
}
```

任何不能确认许可证、缺少关键 PBR map、纹理比例不可信或在实际书架上出现明显重复的候选都不进入仓库。

## 6. 封面资产策略

当前 5 本书没有专用封面，这是 v2 的阻塞项，不再用渐变卡片掩盖。

执行策略：

1. 使用 `imagegen` 为每本书生成无文字的原创 2:3 主视觉，统一为“高级中文技术出版物”系列，但每本有独立图形语言。
2. 用确定性排版管线叠加真实中文书名、可选副标题和作者；字体、字号、safe area 在导出时固定。
3. 输出 `cover.webp`，长边建议 1024–1536；视觉验收通过后再压缩到 runtime 版本。
4. 封面作为 vault 中真实图书资产，由现有 `cover` 协议加载；不把当前 5 本封面硬编码进插件。
5. 缺 cover 的其他书只允许使用预制的中性纸封纹理 + CanvasTexture 标题作为降级；该状态必须显示“缺专用封面”的诊断，不进入视觉验收样本。

`imagegen` 只负责封面插画，不负责生成 normal/roughness/AO。PBR 微表面必须来自协调的材质包或资产制作流程。

## 7. 渲染架构

```text
LibraryRenderer
  ├── CatalogAdapter               # 复用现有 catalog
  ├── LibraryDomOverlay            # 搜索、分页、状态、a11y
  └── LibraryScene
      ├── RendererHost              # WebGLRenderer/context/resize
      ├── AssetRepository           # embedded GLB/HDR + vault cover textures
      ├── ShelfSystem               # shelf model and framing
      ├── BookSystem                # model pool, per-book materials, raycast ids
      ├── SceneLayout               # responsive physical positions
      ├── LightingRig               # HDR/PMREM/key/fill/shadows
      ├── SelectionTimeline         # continuous motion state machine
      ├── QualityController         # DPR, shadow, AO, texture tier
      └── ResourceTracker           # explicit dispose and context recovery
```

### 7.1 Renderer

- v2 基线使用 Three.js `0.185.1` 的 `WebGLRenderer`；暂不使用 WebGPU，避免把 Obsidian/Electron 与移动端能力差异引入第一轮视觉证明。
- 使用 Linear-sRGB 工作空间、sRGB display output 和 ACES tone mapping。
- 环境光由 HDRI 经 `PMREMGenerator` 预过滤，保证不同 roughness 有一致反射响应。
- renderer/context 在 Library View 生命周期内保持单例；分页只替换 scene content，不反复创建 WebGL context。
- idle scene 采用按需渲染：动画、hover、resize、texture load 时请求帧；静止后停止 RAF。

### 7.2 光照与阴影

- shelf 使用 baked AO；动态书与层板使用 renderer shadow map。
- 只允许一个主要投影光源，控制 shadow atlas 成本。
- high profile 可启用轻量 GTAO/contact AO；medium/low 关闭 postprocessing，依赖 baked AO + shadow。
- 景深只在选书 focus 阶段渐入，idle 不模糊封面文字。

### 7.3 交互与语义双轨

- 鼠标/触摸通过 `Raycaster` 命中可见 `BookRoot`。
- DOM 保留等价 `<ul>` 和 button 语义，但不渲染可见书卡；键盘焦点改变时驱动 scene selection。
- 可见 focus ring 可以是投影到屏幕的普通 DOM outline，或 scene outline；不能依赖颜色材质表达。
- 搜索、分页和诊断继续使用 DOM，不放进 canvas。

## 8. 动效系统

### 8.1 原则

拟物不等于把刚体物理引擎打开。真实感需要重量和连续性，但产品动画必须可编排、可取消、可复现。因此使用“物理启发、艺术指导”的确定性时间线，不引入 Rapier/Ammo。

关键原则：

- 从点击到退场始终是同一个 `BookRoot`，不 clone，不 screenshot，不切换几何体。
- 从 shelf group 重挂到 focus group 时保留 world transform。
- 位移走三次 Bezier/Catmull-Rom 曲线；旋转用 quaternion slerp；微小 overshoot 用 critically damped spring。
- 封面与 page fan 使用 GLB 内的 `AnimationClip` / `AnimationMixer`。
- 所有阶段共享同一个 scene clock，避免 CSS/WAAPI/RAF 三套时钟漂移。

### 8.2 默认时间线

| 阶段 | 区间 | 行为 |
| --- | ---: | --- |
| `grasp` | 0–90ms | 书向内 1–2mm 后立即释放，产生被抓取的重量感；邻书只有极轻的遮挡变化 |
| `extract` | 70–260ms | 沿局部 Z 轴抽出，轻微抬升和 1–2° roll；接触阴影自然脱离层板 |
| `focus` | 190–500ms | 沿曲线到相机前方，转正；相机只做很小 dolly，背景景深缓慢增强 |
| `open` | 380–720ms | `cover_open` 与 `pages_fan` 重叠播放；封面角度、页扇和阴影同步 |
| `handoff` | 650–850ms | 纸面亮度与 Markdown view 交叉，随后执行 Obsidian navigation |

总时长目标 `650–850ms`，比 v1 更慢但通过重叠保持利落。hover 只做 120–180ms 的 3–6mm 前移和小角度转向，不放大整本书。

### 8.3 取消和 reduced motion

- Escape、view close、route change 都按当前 normalized time 反向或快速收束，不能瞬移回架。
- reduced motion 不执行镜头移动、roll、封面大旋转和景深；选中书做 100–140ms 亮度/轮廓确认后导航。
- navigation failure 将书沿可逆时间线放回原 world transform，并恢复键盘焦点。

### 8.4 卡顿控制

- 进入 view 后预载基础 GLB/HDR，并在用户可点击前完成 shader warm-up。
- 当前页 cover texture 完成 decode/upload 后再解除 skeleton/loading 状态。
- 动画期间禁止 catalog reconcile、纹理切换和 renderer resize；事件排队到 handoff/cancel 后处理。
- delta time 上限截断，避免窗口恢复时一帧跳完整段动画。

## 9. 响应式与质量档

响应仍以 Obsidian leaf 容器为准，但变化的是 scene layout/camera，而不是 CSS grid。

| Profile | 宽度 | 书/层 | 渲染策略 |
| --- | ---: | ---: | --- |
| `mobile-narrow` | `<480` | 2 | DPR 上限 1.25、512/1K texture、baked AO、无 post FX |
| `mobile-wide` | `480–719` | 3 | DPR 上限 1.35、1K texture、单 shadow light |
| `tablet` | `720–1023` | 4 | DPR 上限 1.5、1K texture、可选轻量 AO |
| `desktop` | `≥1024` | 6 | DPR 上限 1.75、1K/2K texture、soft shadow、高档可用 GTAO |

规则：

- drawing buffer 受最大像素数限制，不直接使用完整 `devicePixelRatio`。
- profile 改变时，书在 220–320ms 内移动到新目标位；分页 anchor 逻辑继续复用。
- resize 中不重新加载模型/纹理，只更新 renderer、camera 和目标 transform。
- 自动质量控制只允许降 DPR、shadow/FX/texture tier；不得把 PBR scene 替换成 CSS 假材质。

## 10. 发布与资产打包

Obsidian 社区安装只下载 `main.js`、`manifest.json` 和可选 `styles.css`。因此公共版本不能依赖插件目录中的额外 GLB/HDR/texture 文件。

v2 采用：

- 源码仓库：`assets-source/` 保存 Blender、master texture、HDRI 与 provenance。
- runtime 资产：构建阶段把精简 GLB/HDR/texture 作为 binary/data module 内嵌到 `main.js`。
- GLB 使用 embedded WebP/AVIF texture；第一轮不引入 KTX2 WASM，先控制打包复杂度。
- vault cover 不进入 bundle，通过 `vault.getResourcePath()` 动态加载。
- 本地开发可以查看独立资产文件，但生产构建必须在只存在三个官方文件时运行。

预算从 v1 的 150KB 调整为：

| 指标 | v2 预算 |
| --- | ---: |
| `main.js`（含 Three + base assets） | 目标 6–12MB，硬上限 15MB |
| base GLB geometry + embedded maps | ≤4MB |
| HDR environment | ≤1MB |
| 当前页 cover GPU memory | desktop ≤48MB；mobile ≤20MB |
| draw calls | desktop ≤80；mobile ≤45 |
| triangles | desktop ≤250k；mobile ≤120k |
| shader/material variants | ≤12 |

如果 15MB 内无法达到视觉门槛，先削减模型/纹理冗余，不退回 CSS 材质。

## 11. 协议影响

v2 第一轮不要求升级 `schemaVersion`。现有字段足够驱动：

- `cover` → cover baseColor texture。
- `appearance.material` → cloth/paper/leather/plain material preset。
- `appearance.accent` → 无 cover 降级纹理的排版强调色。

visual prototype 通过后，可向 v1 schema 增加向后兼容的可选字段：

```json
{
  "appearance": {
    "model": "hardcover-cloth-v1",
    "material": "cloth",
    "thickness": 0.82,
    "wear": 0.08,
    "accent": "#61766B"
  }
}
```

`thickness/wear` 必须限值；不得接受 shader code、远程 texture URL 或任意 material JSON。

## 12. 迁移边界

保留：

- `src/catalog/**`
- `src/platform/vault-catalog-source.ts`
- `src/views/**` 的 view/refresh/navigation 合同
- `src/ui/library-model.ts`
- manifest/schema/tests

重写或删除：

- `.tactile-shelf-*` / `.tactile-book-*` 材质与书体 CSS
- visible `BookCard` DOM faces
- `CssWaapiDriver`
- 程序化 gradient/noise cover

新增：

```text
src/scene/
  library-scene.ts
  renderer-host.ts
  asset-repository.ts
  shelf-system.ts
  book-system.ts
  scene-layout.ts
  lighting-rig.ts
  quality-controller.ts
  resource-tracker.ts
src/motion/
  selection-timeline.ts
  motion-state.ts
assets-source/
  blender/
  materials/
  environment/
  provenance/
```

## 13. 实施顺序

### Phase 0：冻结 v1 作为失败基线

- 保留本轮真实截图和现有自动化。
- 不再花时间修 CSS 木纹、CSS 书封或 WAAPI clone。
- 为 v2 建立独立 visual harness，能用真实 5 本书标题运行。

退出条件：v1 截图、尺寸、缺陷表与性能基线可复现。

### Phase 1：独立视觉原型，先证明“像”

实现状态：**已完成，等待用户静态质感验收**。实现与截图证据见 [006](006-phase-1-visual-prototype-report.md)。

- 在浏览器 harness 中只做一个 shelf GLB、两种 book GLB、一个 HDR lighting rig。
- 使用真实 5 本书的临时 cover texture。
- 覆盖 1440×900、768×900、390×844。
- 只实现 idle、hover、selected still；先不接 Obsidian catalog。

退出条件：用户先验收静态质感。没有通过前，不接入插件、不写响应式业务代码。

### Phase 2：选书动画原型，证明“动得像”

- 同一对象完成 extract/focus/open。
- Blender baked `cover_open/pages_fan` clip 接入 `AnimationMixer`。
- 录制 60fps 视频和逐帧性能 trace。

退出条件：用户验收动效；桌面 p95 frame ≤16.7ms，单帧长任务不得在交互阶段超过 50ms。

### Phase 3：资产管线与真实封面

- 固化 Blender export preset、runtime optimize、provenance manifest。
- 用 `imagegen` 生成当前 5 本无文字封面主视觉，并完成确定性排版。
- 构建自包含 `main.js`，验证只复制官方三个文件即可加载。

退出条件：干净测试 vault 离线安装成功；所有 runtime 资产可追溯。

### Phase 4：集成现有插件

- 用 scene adapter 替换 visible `LibraryApp` shelf。
- 接入 search/page/catalog refresh/navigation。
- 建立 DOM a11y mirror 与 pointer raycast 双轨。

退出条件：真实 `outputs/books/` 仍为 5 本/107 章；三入口与原生 Markdown 导航不回归。

### Phase 5：响应式、移动端与资源生命周期

- 四种 scene profile、动态 quality、context lost/restore。
- view close/reopen、分页、主题变化、Vault refresh 的资源释放测试。
- mobile 实机或模拟器 HAT。

退出条件：达到第 14 节验收门，且重复打开/关闭 20 次不增长 WebGL context、book instance 或 texture 引用。

## 14. v2 验收门

### 14.1 视觉

1. 真实截图中不出现任何可见 DOM card/button 背板。
2. 木材、布、纸的粗糙度和微表面必须随相机/光源改变；静态纯色贴图不算通过。
3. 书和层板之间存在方向正确、距离连续的接触阴影。
4. 当前 5 本都有独立真实封面；不接受统一金框换色。
5. 空层板仍有真实几何、木纹方向和光照，不是重复 CSS 横条。
6. 1440/768/390 三种 viewport 无拉伸、裁切、横向滚动或控件遮挡。

### 14.2 动效

1. 点击首帧与抽出首帧的书屏幕位置连续，不得出现 clone 跳变。
2. 抽出时接触阴影逐渐脱离，转正时旋转轴和书脊一致。
3. 封面绕真实 hinge 打开，page fan 与封面动作相互关联。
4. 桌面 p95 frame ≤16.7ms；mobile p95 ≤33.3ms；交互阶段无明显 shader/texture upload hitch。
5. Escape/reduced-motion/navigation failure 都有确定性结果，无 orphan canvas/object/RAF。

### 14.3 产品与工程

1. 搜索、分页、5 本/107 章、三入口、Vault refresh、Markdown navigation 全部保留。
2. WebGL failure 显示真实封面 DOM fallback，并明确说明 3D 不可用。
3. 生产安装只需要 `main.js/manifest.json/styles.css`。
4. 资源 dispose/context restore 有自动化或 HAT 证据。

## 15. 风险与控制

| 风险 | 控制 |
| --- | --- |
| 3D 资产制作成为主要成本 | 先只做 1 shelf + 2 book archetypes；通过视觉门后再扩 |
| main.js 从 KB 变成 MB | 明确以 15MB 为上限；build report 分拆 engine/geometry/texture/HDR |
| 移动 GPU 掉帧 | baked AO、DPR cap、texture tier、关闭 post FX；仍保持 PBR 几何 |
| Obsidian 只安装三个文件 | production 将基础资产内嵌 main.js；干净 vault 验证 |
| cover texture 污染/远程加载 | 只允许 vault-local 文件，经现有 path policy 与 resource URL |
| WebGL context 泄漏 | renderer 单例、ResourceTracker、20 次 open/close HAT、context loss 测试 |
| 过度“游戏化” | 禁止 orbit control、强 bloom、镜头绕场和持续 idle 动画 |
| 真实物理不美观/不可控 | 不上刚体引擎；使用可逆、可编排的物理启发时间线 |

## 16. 已确认重大决策

> 接受为了真实 GLB/PBR/HDR 资产，把自包含 `main.js` 从约 68KB 提升到目标 6–12MB、硬上限 15MB。

状态：**用户已于 2026-07-17 接受**。Obsidian 官方安装只下载三个插件文件，较大的自包含 bundle 用于确保 GLB/PBR/HDR 离线可用；资产仍须遵守第 10 节的分项预算和 15MB 硬上限。

下一步按该决策推进 Phase 1 visual prototype。

## 17. Source Manifest

### Sources

- 用户验收反馈（2026-07-17）：当前界面缺乏真实拟物感、动画不流畅；要求重新规划并禁止使用 CSS 手工模拟材质。
- 真实失败截图：[v1-acceptance-failure-2026-07-17.png](assets/v1-acceptance-failure-2026-07-17.png)，`3270×1772`。
- 当前实现：仓库 `src/ui/library-app.tsx`、`src/motion/css-waapi-driver.ts`、`styles.css`。
- [Three.js WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html)。
- [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)。
- [Three.js Animation system](https://threejs.org/manual/en/animation-system.html)。
- [Three.js PMREMGenerator](https://threejs.org/docs/pages/PMREMGenerator.html)。
- [Three.js color management](https://threejs.org/manual/en/color-management.html)。
- [Three.js responsive rendering](https://threejs.org/manual/en/responsive.html)。
- [Khronos glTF 2.0 PBR specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html)。
- [Blender glTF export](https://docs.blender.org/manual/en/3.3/addons/import_export/scene_gltf2.html)。
- [Poly Haven CC0 license](https://polyhaven.com/license)。
- [ambientCG CC0 license and asset library](https://ambientcg.com/)。
- [Obsidian community plugin installation files](https://github.com/obsidianmd/obsidian-releases#how-community-plugins-are-pulled)。

### Produced artifacts

- 本 v2 视觉重构规格。
- 持久化的 v1 真实验收失败截图。
- 对旧 001/002/003/004 与规格索引的 supersede 标记。

### Key decisions

- Three.js shared scene 从条件 spike 升级为 v2 核心。
- 真实 GLB + PBR + HDR 取代 CSS material/book faces。
- 动效使用同一 Object3D + art-directed timeline + baked book clips，不使用 DOM clone 或刚体物理引擎。
- 先独立证明静态质感和选书动效，再集成 Obsidian 业务。
- 生产构建内嵌基础资产，以满足 Obsidian 三文件安装合同。
- 用户已接受 6–12MB 目标、15MB 硬上限的自包含运行时预算。
- 几何与动画在 Blender 自制；表面材质与 HDRI 优先采用有完整 provenance 的 CC0 扫描资产；`imagegen` 只生成封面插画。

### Verification evidence

- 真实截图已以原始分辨率复制并视觉审查。
- Three.js 当前 npm 版本核对为 `0.185.1`，官方文档确认 GLTFLoader 支持 PBR/glTF extensions、AnimationMixer clips、PMREM environment、compressed texture integration 与显式资源释放。
- Obsidian 官方发布资料确认社区安装仅下载 `main.js/manifest.json/styles.css`。

### Open questions / risks

- 当前 5 本专用封面尚未生成；它们是 Phase 3 明确产物。
- 尚未制作 Blender GLB/PBR 资产；Phase 1 将先对候选材质做实景 lookdev 筛选，不因许可证合格就直接采用。
