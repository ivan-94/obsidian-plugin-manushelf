# 006：Phase 1 PBR 视觉原型报告

状态：`Ready for static visual acceptance`
日期：2026-07-17
上游规格：[005：PBR 极致拟物视觉重构 v2](005-pbr-visual-redesign-v2.md)

## 1. 结果

Phase 1 已在独立浏览器 harness 中完成，不再使用 CSS 绘制书架、书本或材质：

- Three.js `0.185.1` 共享 scene、PerspectiveCamera、ACES tone mapping、PMREM HDR environment 和 soft shadow。
- Blender `5.2.0 LTS` 脚本生成可重复的 `.blend`、书架 GLB、精装书 GLB和平装书 GLB。
- 浅橡木、书封织物、纸张、皮革与 studio HDRI 均为有 provenance 的 CC0 扫描资产。
- 当前 5 本真实图书标题作为 fixture；封面是临时 CanvasTexture 出版物排版，不是 CSS 卡片。
- 以 leaf 宽度驱动 2/3/4/6 本每层的真实 scene layout，并改变书架物理宽度和相机 framing。
- 已覆盖 loading、empty、selected、long title 与搜索后的 scene 更新合同。

桌面基线：

![Phase 1 desktop](../../artifacts/visual/phase-1/desktop-default.png)

窄屏基线：

![Phase 1 mobile](../../artifacts/visual/phase-1/mobile-default.png)

选中静态状态：

![Phase 1 selected](../../artifacts/visual/phase-1/desktop-selected.png)

## 2. 设计纪律

- 视觉对象必须来自几何、真实尺度、PBR 微表面、HDR 反射与方向正确的阴影；DOM 只保留搜索、分页和无障碍语义。
- 色彩保持低饱和暖中性；木材允许看见纹理和粗糙度，但不能比图书更抢眼。
- 书按实际模型宽度组成自然书组；稀疏行整体居中，响应式不是把桌面 shelf 等比缩小。
- 图书封面是出版物平面设计，材质感由 normal/roughness 和受光关系承担，不把噪点画进 CSS。
- 搜索和分页是唯一可见控件；不加入设置、筛选或伪装成物理物件的按钮。

## 3. 截图修复循环

### Iteration 1

| 优先级 | 截图观察 | 被破坏的规律 | 修复 |
| --- | --- | --- | --- |
| P0 | 原始 oak baseColor 偏黄、对比过强，背板先于书成为视觉主体 | 材质真实不等于直接照搬扫描原色；艺术方向要求浅橡木和克制对比 | 新增 Sharp 资产处理步骤：saturation `0.45`、contrast compression、WebP 88；normal/roughness/AO 保持原始物理数据 |
| P0 | 平装书只有空白纸块，封面 artwork 没有落到相机侧 | 两种模型必须共享同一 cover contract | 平装书使用显式 front artwork plane；精装书仍绑定真实 `CoverFront`，为 Phase 2 hinge 动画保留父子关系 |
| P0 | selected/long 截图出现黑色未绘制区域 | 首次加载后重复替换 scene content，和截图时机形成竞态 | 初始化只创建一次 book instances；后续只在搜索结果变化时替换；selected 在初始 scene 稳定后触发 |
| P1 | 书组呈严格等分网格 | 物理书宽和自然排布不应泄漏 CSS grid 规律 | 增加确定性宽度、厚度、高度、微小位置和 lean 差异；稀疏行仍以组为单位居中 |

### Iteration 2

- 木材降为浅、中性背景，纹理仍随光照可见。
- 精装和平装封面均正确显示；5 本书的宽度、厚度和姿态不再完全一致。
- selected 书保持同一 Object3D，向相机方向移动并产生连续接触阴影变化。
- 390px 长标题状态和 selected 状态不再出现截图损坏。

## 4. 响应式与状态证据

| Capture | Viewport | 结果 |
| --- | ---: | --- |
| [desktop-default](../../artifacts/visual/phase-1/desktop-default.png) | 1440×900 | 5 本在第一层组成居中书组；三层完整可见 |
| [desktop-selected](../../artifacts/visual/phase-1/desktop-selected.png) | 1440×900 | 同一书体向相机方向突出，无 DOM clone |
| [tablet-default](../../artifacts/visual/phase-1/tablet-default.png) | 768×900 | 4+1 排布；书架按物理宽度收窄 |
| [mobile-default](../../artifacts/visual/phase-1/mobile-default.png) | 390×844 | 2+2+1 排布；无横向滚动或控件遮挡 |
| [mobile-long-title](../../artifacts/visual/phase-1/mobile-long-title.png) | 390×844 | 长中文标题限制在封面 safe area |
| [mobile-empty](../../artifacts/visual/phase-1/mobile-empty.png) | 390×844 | 空架仍是完整 3D scene；DOM 只承载状态文本 |

自动采集结果位于 `artifacts/visual/phase-1/evidence.json`；六个 viewport 的 `scrollWidth === clientWidth`、`scrollHeight === clientHeight`。

## 5. 资产与预算

- 三个 GLB 合计约 `400KB`；`.blend` 源文件约 `112KB`。
- 1K HDRI 约 `1.6MB`。
- 当前全部 1K PBR source/runtime map 约 `7.5MB`；最终 production 只内嵌实际引用和压缩后的 runtime 变体。
- Phase 1 harness 未压缩包约 `1.46MB` JavaScript；Three.js 尚未进入当前 Obsidian `main.js`。
- 资产来源、作者、许可证、处理记录见 `assets-source/provenance/source-manifest.json`；输出 SHA-256 见 `assets-source/provenance/runtime-checksums.sha256`。

## 6. 验证

```text
npm run assets:build      PASS
npm run visual:build      PASS
npm run visual:capture    PASS (6 captures)
npm run typecheck         PASS
```

完整 `npm run check` 在本报告落盘后再次执行。场景布局新增单元测试，覆盖 390/600/768/1440 的 profile 和 5 本书的 2+2+1 / 5+0 排布。

## 7. Phase Gate

本阶段只请求确认静态视觉方向：浅木色、真实材质强度、书架比例、书本尺寸和响应式构图。

确认后进入 Phase 2：同一 Object3D 的 `extract → focus → cover_open → pages_fan` 动效原型。当前没有把 v2 scene 接入 Obsidian，也没有替换已安装的 v1 CSS 插件，避免未验收视觉扩大集成范围。

当前临时封面不是最终封面插画。Phase 3 仍按规格使用 `imagegen` 生成 5 本无文字原创主视觉，再由确定性排版生成 vault-local `cover.webp`。

## 8. Source Manifest

### Sources

- [005：PBR 极致拟物视觉重构 v2](005-pbr-visual-redesign-v2.md)。
- [响应式视觉方向](assets/responsive-library-reference.png)。
- [v1 真实失败截图](assets/v1-acceptance-failure-2026-07-17.png)。
- 当前真实书库 `/Users/ivan/workspace/ai/ai_llm_wiki/outputs/books/` 的 5 个书目录名称。
- [Poly Haven CC0 license](https://polyhaven.com/license)。
- `assets-source/provenance/source-manifest.json` 中登记的具体资产页与作者。

### Produced artifacts

- `src/scene/` Three.js scene、响应式 layout 与临时封面纹理模块。
- `scripts/blender/generate-library-assets.py` 与生成的 `.blend` / GLB。
- 可校验的 CC0 PBR/HDR 下载、处理与 checksum 管线。
- `tests/visual/v2.html`、自动截图脚本和六张 Phase 1 截图。

### Key decisions

- Phase 1 使用浏览器独立 harness；静态质感通过前不改 Obsidian renderer。
- 原始扫描 baseColor 可以经过可追溯艺术指导处理；normal/roughness/AO 不伪造、不由 imagegen 生成。
- 保持单一共享 scene、单一 camera、单一主要投影光源和按容器宽度选择的质量档。

### Remaining risks

- 需要用户确认静态视觉是否达到进入 Phase 2 的门槛。
- 书封展开与 page fan 尚未在 runtime 播放；GLB 已包含 `cover_open` clip。
- 临时 CanvasTexture 封面将在 Phase 3 被正式 imagegen cover asset 替换。
