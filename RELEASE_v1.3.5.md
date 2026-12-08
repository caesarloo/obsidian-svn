# Vault SVN v1.3.5

[English](#english) | [中文](#chinese)

---

## English

**Release Date:** 2026-12-08

### Update

Committing **newly created** Markdown files with non-ASCII paths no longer fails on Windows.

1. **Upgraded `@caesarloo/simple-svn-client` to 0.3.0**, which adds the input side the earlier versions lacked: it now handles the paths and commit messages handed *to* svn, not just the decoding of svn's output.

2. **Adding new files is now a two-step strategy.** Instead of one plain `svn add`, the plugin first adds per directory (changing the working directory and passing only file names, which bypasses the Windows command-line code-page conversion) with local auto-props skipped; if that still fails, it falls back to a plain add that also adds missing parent directories. After a successful add, the binary properties written by svn's own content probe (`svn:mime-type=application/octet-stream`, `svn:executable`) are removed from text files, so those files are stored — and can be diffed — as text.

3. **Commit failures are now visible.** The full error is always written to the developer console (`Ctrl+Shift+I`), even with debug logging off. The previous build only wrote it when the debug setting was enabled.

### Known limits

- File names that are themselves non-ASCII may still fail on native Windows svn clients (1.14 and older). A Cygwin `svn` is now part of the auto-discovered binary candidates.
- The new add strategy has been verified locally against mocks, not yet end-to-end against a real working copy. The fallback path keeps the behavior no worse than 1.3.4.

### Release Assets

- `dist/main.js` - Plugin main program
- `dist/manifest.json` - Plugin manifest
- `dist/styles.css` - Plugin styles

---

## Chinese / 中文

**发布日期：** 2026-12-08

### 版本更新

提交**新建**的中文路径 Markdown 文件，不再必然失败。

1. **升级 `@caesarloo/simple-svn-client` 到 0.3.0**：补上此前缺失的输入侧——不只是解码 svn 的输出，也处理**递给** svn 的路径与提交信息。

2. **新增文件改为两步策略**。不再直接 `svn add`：先按目录分组添加（把工作目录切到文件所在目录、参数只传文件名，绕开 Windows 命令行的代码页转换），并跳过本机 auto-props；若仍失败，退回普通 add 并补加缺失的父目录。添加成功后，清掉 svn 自身内容探测写入的二进制属性（`svn:mime-type=application/octet-stream`、`svn:executable`），让这些文件按文本入库、也能正常 diff。

3. **提交失败可见**。完整错误现在无条件写入开发者控制台（`Ctrl+Shift+I`），即使没开调试日志。上一版只在开启调试设置时才写。

### 已知边界

- 文件名本身含非 ASCII 时，原生 Windows svn 客户端（1.14 及更早）仍可能失败；Cygwin 版 `svn` 已进入自动探测的候选列表。
- 新的添加策略目前在本地用 mock 验过，尚未在真实工作副本上端到端验证；回退路径保证行为不比 1.3.4 差。

### 发布附件

- `dist/main.js` - 插件主程序
- `dist/manifest.json` - 插件清单
- `dist/styles.css` - 插件样式
