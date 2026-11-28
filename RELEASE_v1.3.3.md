# Vault SVN v1.3.3

[English](#english) | [中文](#chinese)

---

## English

**Release Date:** 2026-11-29

### Update

1. **Fixed: the "Open in Obsidian" button rendered as an empty box.** Since 1.3.0, both file trees (changed files and update results) showed a blank mini button where the open icon should be. The icon itself was fine — `setIcon(..., "file-text")` did insert the SVG. The real cause was layout: Obsidian's global `button` style uses `padding: 4px 12px` with `box-sizing: border-box`, which consumed the entire content width of the fixed `width: 24px` mini button, squeezing the inline SVG to 0 width. The fix does two things:
   - `.svn-mini-btn` now sets `padding: 0`, so the 24px button actually leaves room for its content (the SVG renders at 16×16 again).
   - the open button now renders as the text arrow `↗`, matching the other text mini buttons (`+`, `−`, `↺`); the hover title still reads "Open in Obsidian".

2. **No behavior change to opening files.** The click handler and path normalization are untouched; only the button's icon rendering changed.

### Compatibility

- No configuration or data-format change; existing working copies and staged selections are untouched.
- `minAppVersion` remains 1.13.0; no new Obsidian API is used.
- Local gates: `npm run typecheck`, `npm run lint`, `npm test` (25 tests) and `npm run build` all pass.

### Version Update
- `manifest.json`: 1.3.2 → 1.3.3
- `package.json`: 1.3.2 → 1.3.3
- `package-lock.json`: 1.3.2 → 1.3.3
- `versions.json`: Added 1.3.3
- `README.md`: stable version declaration → 1.3.3

### Release Assets
- `dist/main.js` - Plugin main program
- `dist/manifest.json` - Plugin manifest
- `dist/styles.css` - Plugin styles

---

## Chinese / 中文

**发布日期：** 2026-11-29

### 版本更新

1. **修复：「在 Obsidian 中打开」按钮显示为空白。** 自 1.3.0 起，两棵文件树（变动文件、更新反馈）里这个按钮一直是空白的。图标本身没有问题——`setIcon(..., "file-text")` 确实把 SVG 插进去了。真正的原因是布局：Obsidian 全局 `button` 样式使用 `padding: 4px 12px` 与 `box-sizing: border-box`，把固定 `width: 24px` 的小按钮内容宽度整个吃掉，内联 SVG 被压成 0 宽。修法两处：
   - `.svn-mini-btn` 显式设置 `padding: 0`，24px 的按钮真正留出内容空间（SVG 恢复为 16×16 显示）。
   - 打开按钮改用文字箭头 `↗`，与同一行的其它文字小按钮（`+`、`−`、`↺`）风格一致；悬停提示仍是「在 Obsidian 中打开」。

2. **打开文件的行为没有变化。** 点击处理与路径归一化均未改动，只是按钮的图标渲染方式变了。

### 兼容性

- 配置与数据格式未变化；既有工作副本与暂存选择不受影响。
- `minAppVersion` 仍为 1.13.0；未使用新的 Obsidian API。
- 本地闸门：`npm run typecheck`、`npm run lint`、`npm test`（25 例）、`npm run build` 全部通过。

### 版本更新
- `manifest.json`: 1.3.2 → 1.3.3
- `package.json`: 1.3.2 → 1.3.3
- `package-lock.json`: 1.3.2 → 1.3.3
- `versions.json`: 新增 1.3.3
- `README.md`: 当前稳定版本声明 → 1.3.3

### 发布附件
- `dist/main.js` - 插件主程序
- `dist/manifest.json` - 插件清单
- `dist/styles.css` - 插件样式
