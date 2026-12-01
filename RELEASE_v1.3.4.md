# Vault SVN v1.3.4

[English](#english) | [中文](#chinese)

---

## English

**Release Date:** 2026-12-01

### Update

1. **Fixed: Chinese text in the diff view could be rendered as mojibake.** The compare view showed content like `浠诲姟璇︽儏: …` instead of `任务详情: …` for some files. Neither the file nor the repository was damaged — the corruption happened only while decoding the output of `svn diff`.

   The root cause was in the bundled SVN client library: a native Windows `svn` (such as the one shipped with TortoiseSVN) prints the `Index:` / `---` / `+++` path headers in the local code page (GBK on Chinese Windows) while the hunk lines keep the file's own bytes (UTF-8). The library decoded the whole output as a single encoding, so one half was always wrong. It also explained the odd pattern: **small diffs** (where the output is short) fell back to GBK and mangled the content, while **larger diffs** only lost the header lines — which are discarded before rendering, so they looked fine.

   This release upgrades `@caesarloo/simple-svn-client` from 0.2.0 to 0.2.1, which decodes `diff` output line-by-line: structural lines (`Index:` / `---` / `+++` / `@@` / `\ No newline`) are passed through byte-for-byte and are not decoded, and hunk content lines are decoded as UTF-8 with a GBK fallback. The content shown in the compare view is no longer affected by the headers.

2. **No other behavior change.** `status` / `update` / `log` / commit flows are untouched; they were never affected because their output uses a single encoding. No setting, working-copy layout or `data.json` value is changed.

### Compatibility

- No configuration or data-format change; existing working copies and staged selections are untouched.
- `minAppVersion` remains 1.13.0; no new Obsidian API is used.
- If you had worked around this by pointing `svnBinaryPath` at a Cygwin `svn`, that workaround can stay or be reverted to the default — both paths work with this fix.
- Local gates: `npm run typecheck`, `npm run lint`, `npm test` (25 tests) and `npm run build` all pass.

### Version Update
- `manifest.json`: 1.3.3 → 1.3.4
- `package.json`: 1.3.3 → 1.3.4
- `package-lock.json`: 1.3.3 → 1.3.4
- `versions.json`: Added 1.3.4
- `README.md`: stable version declaration → 1.3.4

### Release Assets
- `dist/main.js` - Plugin main program
- `dist/manifest.json` - Plugin manifest
- `dist/styles.css` - Plugin styles

---

## Chinese / 中文

**发布日期：** 2026-12-01

### 版本更新

1. **修复：变更比较视图里的中文可能显示成乱码。** 部分文件在比较视图里显示为 `浠诲姟璇︽儏: …` 而不是 `任务详情: …`。**文件与版本库都没有损坏**——乱码只发生在解码 `svn diff` 输出的这一步。

   根因在插件使用的 SVN 客户端库：原生 Windows 的 `svn`（例如 TortoiseSVN 自带的那一份）会把 `Index:` / `---` / `+++` 这些路径头按本机代码页（中文 Windows 即 GBK）打印，而 hunk 内容行保持文件原字节（UTF-8）。库对整份输出只判一种编码，必然有一半是错的。这也解释了它的怪脾气：**改动小**（diff 输出短）时会落到 GBK 分支、把正文解坏；**改动大**时只错在随后被丢弃的头部行，所以看起来一切正常。

   本版把依赖 `@caesarloo/simple-svn-client` 从 0.2.0 升到 0.2.1，对 `diff` 输出按行分流解码：结构行（`Index:` / `---` / `+++` / `@@` / `\ No newline`）原样透传、不参与解码，hunk 内容行按 UTF-8 解、失败回退 GBK。比较视图里显示的内容不再受头部行影响。

2. **其它行为没有变化。** `status` / `update` / `log` 与提交链路均未改动——它们的输出本来就只有一种编码，此前也不受影响。设置、工作副本结构与 `data.json` 的值都没有改动。

### 兼容性

- 配置与数据格式未变化；既有工作副本与暂存选择不受影响。
- `minAppVersion` 仍为 1.13.0；未使用新的 Obsidian API。
- 如果你此前把 `svnBinaryPath` 改到 Cygwin 的 `svn` 绕过这个问题，保留或改回默认都可以——本版两条通道都能正常工作。
- 本地闸门：`npm run typecheck`、`npm run lint`、`npm test`（25 例）、`npm run build` 全部通过。

### 版本更新
- `manifest.json`: 1.3.3 → 1.3.4
- `package.json`: 1.3.3 → 1.3.4
- `package-lock.json`: 1.3.3 → 1.3.4
- `versions.json`: 新增 1.3.4
- `README.md`: 当前稳定版本声明 → 1.3.4

### 发布附件
- `dist/main.js` - 插件主程序
- `dist/manifest.json` - 插件清单
- `dist/styles.css` - 插件样式
