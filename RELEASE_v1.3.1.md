# Vault SVN v1.3.1

[English](#english) | [中文](#chinese)

---

## English

**Release Date:** 2026-11-28

### Update

1. **Upgraded the SVN client library to `@caesarloo/simple-svn-client@0.2.0`** — the plugin's SVN layer now uses 0.2.0 instead of 0.1.0. That release fixes text corruption in output decoding, mojibake in Chinese error messages and working-copy paths, **dropped conflicts in `svn update` results** (svn still exits 0 when conflicts exist), dropped content lines in diff parsing, XML entity handling in `svn log`, several status mis-mappings, `@` in file names being treated as a peg revision, and over-broad input validation that rejected legitimate names. No plugin settings or data formats change.

2. **Type adaptation for the new status enum** — `SvnPanelView.showFileDiff()` now accepts the client's `UpdateEntryStatus` (which includes values such as `conflicted`), and `UpdateEntryStatus` is re-exported from the plugin's types. No behavior change.

### Compatibility

- No configuration or data-format change; existing working copies and staged selections are untouched.
- `minAppVersion` remains 1.13.0; no new Obsidian API is used.
- Local gates: `npm run typecheck`, `npm run lint`, `npm test` (25 tests) and `npm run build` all pass.

### Version Update
- `manifest.json`: 1.3.0 → 1.3.1
- `package.json`: 1.3.0 → 1.3.1
- `package-lock.json`: 1.3.0 → 1.3.1
- `versions.json`: Added 1.3.1
- `README.md`: stable version declaration and latest release links → 1.3.1

### Release Assets
- `dist/main.js` - Plugin main program
- `dist/manifest.json` - Plugin manifest
- `dist/styles.css` - Plugin styles

---

## Chinese / 中文

**发布日期：** 2026-11-28

### 版本更新

1. **SVN 客户端库升级到 `@caesarloo/simple-svn-client@0.2.0`** — 插件的 SVN 底层从 0.1.0 升到 0.2.0。该版本修复了输出解码损坏文本、中文报错与中文工作副本路径乱码、**`svn update` 结果丢失冲突**（svn 有冲突时退出码仍是 0）、diff 解析丢内容行、`svn log` 的 XML 实体处理、多处 status 误映射、文件名含 `@` 被当成 peg revision，以及过宽的输入校验误伤合法文件名。插件设置与数据格式均未变化。

2. **状态枚举的类型适配** — `SvnPanelView.showFileDiff()` 的 `updateStatus` 改为接受客户端的 `UpdateEntryStatus`（含 `conflicted` 等值），`types.ts` 重新导出该类型。无行为变化。

### 兼容性

- 配置与数据格式未变化；既有工作副本与暂存选择不受影响。
- `minAppVersion` 仍为 1.13.0；未使用新的 Obsidian API。
- 本地闸门：`npm run typecheck`、`npm run lint`、`npm test`（25 例）、`npm run build` 全部通过。

### 版本更新
- `manifest.json`: 1.3.0 → 1.3.1
- `package.json`: 1.3.0 → 1.3.1
- `package-lock.json`: 1.3.0 → 1.3.1
- `versions.json`: 新增 1.3.1
- `README.md`: 当前稳定版本声明与最新发布页链接 → 1.3.1

### 发布附件
- `dist/main.js` - 插件主程序
- `dist/manifest.json` - 插件清单
- `dist/styles.css` - 插件样式
