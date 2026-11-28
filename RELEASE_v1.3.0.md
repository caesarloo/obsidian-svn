# Vault SVN v1.3.0

[English](#english) | [中文](#chinese)

---

## English

**Release Date:** 2026-11-28

### Update

1. **Open files directly from both file trees** — Every file row in the *Changed Files* tree and in the *Update Feedback* list now has an *Open in Obsidian* button next to the file name. Clicking it opens that file in a new editor tab, so you no longer have to leave the panel and find the note in the file explorer. Clicking the file name itself keeps its previous behavior (diff in the changed-files tree, diff or file content in the update list).

2. **Clearer feedback when a file cannot be opened** — Entries that no longer exist on disk (for example `deleted` / `missing` items) now show a localized notice instead of a raw path, and folder entries are reported as such. Paths are normalized first (leading `./` and slash, backslashes) so entries returned by `svn update` resolve correctly inside the vault.

### Version Update
- `manifest.json`: 1.2.4 → 1.3.0
- `package.json`: 1.2.4 → 1.3.0
- `package-lock.json`: 1.2.4 → 1.3.0
- `versions.json`: Added 1.3.0
- `README.md`: stable version declaration and latest release links → 1.3.0

### Release Assets
- `dist/main.js` - Plugin main program
- `dist/manifest.json` - Plugin manifest
- `dist/styles.css` - Plugin styles

---

## Chinese / 中文

**发布日期：** 2026-11-28

### 新增

1. **两棵文件树都能一键打开文件** — 变动文件（文件树）与更新反馈列表里的每个文件行，文件旁都新增了「在 Obsidian 中打开」按钮。点击后会在新的编辑器标签页中打开该文件，不必离开面板再去文件浏览器里找这条笔记。点击文件名本身仍保持原有行为：变动文件树里看差异，更新列表里看差异或文件内容。

2. **无法打开时给出明确提示** — 磁盘上已不存在的条目（如已删除、缺失状态）改为显示本地化的提示信息，不再只弹一个裸路径；文件夹条目也会明确提示无法作为文件打开。路径会先做归一化（前导 `./` 与斜杠、反斜杠），确保 `svn update` 返回的条目能在 vault 内正确解析。

### 版本更新
- `manifest.json`: 1.2.4 → 1.3.0
- `package.json`: 1.2.4 → 1.3.0
- `package-lock.json`: 1.2.4 → 1.3.0
- `versions.json`: 新增 1.3.0
- `README.md`: 当前稳定版本声明与最新发布页链接 → 1.3.0

### 发布附件
- `dist/main.js` - 插件主程序
- `dist/manifest.json` - 插件清单
- `dist/styles.css` - 插件样式
