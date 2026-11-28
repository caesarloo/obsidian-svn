# Vault SVN v1.3.2

[English](#english) | [中文](#chinese)

---

## English

**Release Date:** 2026-11-28

### Update

A maintenance release: the lint plugin is upgraded and dependency updates are now tracked automatically. No changes to SVN behavior or settings.

**1. eslint-plugin-obsidianmd upgraded to 0.6.0**

The repository already used `obsidianmd.configs.recommended`, so the rule set expands with the plugin version. `npm run lint` passes with no problems.

**2. Dependency updates tracked automatically**

Added `.github/dependabot.yml` (weekly npm checks, at most 5 open PRs).

**3. Line endings normalized to LF**

The remaining CRLF files in the working tree now use LF, matching the repository's `.gitattributes` (`* text=auto`, `*.json`/`*.md`/`*.css` with `eol=lf`).

### Release Assets

- `dist/main.js` - Plugin main program
- `dist/manifest.json` - Plugin manifest
- `dist/styles.css` - Plugin styles

---

## Chinese / 中文

**发布日期：** 2026-11-28

### 版本更新

维护性版本：升级 lint 插件、依赖更新改为自动跟踪。SVN 行为与设置无变化。

**1. eslint-plugin-obsidianmd 升级到 0.6.0**

仓库本来就用 `obsidianmd.configs.recommended`，随插件版本升级规则集自动扩展。`npm run lint` 无问题。

**2. 依赖更新自动跟踪**

新增 `.github/dependabot.yml`（每周检查 npm 依赖，最多 5 个 PR）。

**3. 行尾统一为 LF**

工作区残留的 CRLF 文件改为 LF，与仓库的 `.gitattributes`（`* text=auto`，`*.json`/`*.md`/`*.css` 为 `eol=lf`）一致。

### 发布附件

- `dist/main.js` - 插件主程序
- `dist/manifest.json` - 插件清单
- `dist/styles.css` - 插件样式
