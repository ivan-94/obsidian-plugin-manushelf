# 008：Manushelf 1.0 发布 Runbook

状态：`1.0.0 released; 1.0.1 marketplace remediation in progress`

## 1. 目标与边界

本 Runbook 把同一个已冻结提交发布为 GitHub `1.0.0` Release，并提交到 Obsidian Community Plugins。发布包只包含 `main.js`、`manifest.json` 和 `styles.css`；不在 Release 后替换同版本附件。

兼容性与性能已经由用户在真实测试 Vault 验收（2026-07-18），本轮不重复执行原 Gate 2/3。发布仍保留构建、单元测试、响应式截图回归和安装包完整性校验。

## 2. 发布前冻结

候选提交必须满足：

- 工作区干净，默认分支为 `main`，远端 CI 通过。
- `manifest.json` 与 `package.json` 均为 `1.0.0`；`versions.json` 映射到相同 `minAppVersion`。
- `CHANGELOG.md` 已建立 `1.0.0` 条目，README 展示真实 light/dark/mobile/editor 截图。
- `npm run check` 与 `npm run visual:modal` 通过。
- `main.js` 未被 Git 跟踪；锁文件、许可证、安全说明和第三方资产声明已提交。
- 候选产物已部署到独立 Vault 并由用户确认，不再加入首发功能。

## 3. GitHub Release

1. 记录候选提交 SHA，并再次从干净工作区执行 `npm ci && npm run check`。
2. 推送 `main`，等待 CI 通过。
3. 创建并推送精确标签 `1.0.0`，不使用 `v1.0.0`。
4. `.github/workflows/release.yml` 校验 tag 与 manifest，并创建包含三个附件的 GitHub Release。
5. 从 GitHub 重新下载 `main.js`、`manifest.json`、`styles.css`，确认文件非空、版本正确且能在空白 Vault 安装。
6. 发布后发现问题时递增到 `1.0.1`；不移动标签、不覆盖 `1.0.0` 附件。

## 4. Community Plugins 提交

当前官方流程不是直接修改 `community-plugins.json`：

1. 登录 [Obsidian Community](https://community.obsidian.md/) 并绑定拥有仓库权限的 GitHub 账号。
2. 在侧边栏打开 **Plugins → New plugin**。
3. 填写公开仓库 `https://github.com/ivan-94/obsidian-plugin-manushelf`。
4. 阅读并由仓库所有者确认开发者政策、隐私与支持承诺后提交。
5. 自动审核如果要求修改，提交代码、递增版本并发布新的 GitHub Release；通过前插件不会出现在应用内目录。
6. 初次收录后，常规更新只发布新的 GitHub Release。

## 5. 首发后处理

- 通过 GitHub Issues 接收缺陷，不加入客户端遥测或远程诊断上传。
- P0 缺陷发布补丁版本；普通增强进入 `Unreleased`，不混入紧急补丁。
- 保留历史 Release 和 `versions.json` 兼容映射。
- README、Manifest 或插件 ID/名称发生用户可见变化时，先复核官方 Manifest 规范。

### 5.1 首次自动审核结果

`1.0.0` 已在 2026-07-18 创建 Community 条目并点击 Publish。自动审核识别到一个阻断 Error：`src/scene/library-scene.ts` 直接写入静态 cursor 样式，违反 `obsidianmd/no-static-styles-assignment`。`1.0.1` 将 cursor 状态改为插件作用域 CSS class。

审核同时给出两个非阻断项：`main.js` 大于 5 MB，会影响 Obsidian Sync Standard 同步；Release 缺少 GitHub artifact attestations。前者是内嵌 3D/PBR 资产的已接受产品权衡，后者进入发布工程改进，不与本次审核修复混合。

## 6. 回滚原则

- 标签推送前失败：修复候选提交后重新执行全部校验。
- 标签推送后失败：停止市场提交并发布更高补丁版本，不改写已经公开的版本。
- 已上架后出现严重问题：在 README 和 Release notes 标记已知问题，优先发布补丁；需要下架时通过官方社区渠道处理。

## 7. Source Manifest

### Sources

- 本线程发布决策与用户验收结论（2026-07-18）。
- [007 生产化与市场上架规格](007-production-and-marketplace-roadmap.md)。
- [Obsidian 官方提交插件流程](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin)（2026-07-18 复核）。
- [Obsidian Manifest 规范](https://docs.obsidian.md/Reference/Manifest)（2026-07-18 复核）。
- [Obsidian October 插件自检清单](https://docs.obsidian.md/oo/plugin)（2026-07-18 复核）。

### Release decisions

- 首个公开市场版本为 `1.0.0`，标签不带 `v`。
- GitHub Release 与市场提交分开：先验证可安装的 Release，再由仓库所有者确认官方门户条款并提交。
- 任何审核修复都使用递增版本，不替换已发布附件。
- 用户已接受兼容性与性能，不重复执行 Gate 2/3。
- 首次审核修复使用 `1.0.1`，保留不可变的 `1.0.0` 标签与附件。
