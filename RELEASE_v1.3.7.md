# Vault SVN v1.3.7

[English](#english) | [中文](#chinese)

---

## English

**Release Date:** 2026-12-10

### Update

On Windows the plugin now uses exactly one SVN client: TortoiseSVN's own `svn.exe`.

1. **Upgraded `@caesarloo/simple-svn-client` to 0.3.2.** The library no longer keeps a list of interchangeable clients. On Windows its only candidate is `C:\Program Files\TortoiseSVN\bin\svn.exe`; other platforms use `svn` on `PATH`.

2. **No more switching clients.** 0.3.0 added a Cygwin `svn` candidate and retried with it when a native client reported an addressing failure such as `W155010`. That retry path has been removed: whatever `svn.exe` is configured or found is the one used, and its error is returned as-is. There is no Cygwin fallback, no SlikSvn/VisualSVN candidate, and no `where`/`which` PATH probe.

3. **Settings default changed.** The SVN executable field now defaults to empty instead of the bare name `svn`. Empty means "use TortoiseSVN's default path" on Windows. An existing saved value of `svn` is treated as empty on upgrade; an absolute path you entered yourself is kept unchanged.

4. **If TortoiseSVN is not in the default location**, set the absolute path of its `svn.exe` in the plugin settings. Non-ASCII file names that TortoiseSVN still cannot address are an accepted limit; the plugin will not switch to another client to work around them.

### Release Assets

- `dist/main.js` - Plugin main program
- `dist/manifest.json` - Plugin manifest
- `dist/styles.css` - Plugin styles

---

## Chinese / 中文

**发布日期：** 2026-12-10

### 版本更新

Windows 上只使用一个 SVN 客户端：TortoiseSVN 自带的 `svn.exe`。

1. **升级 `@caesarloo/simple-svn-client` 到 0.3.2**。该库不再维护可互换的客户端列表：Windows 上唯一的候选是 `C:\Program Files\TortoiseSVN\bin\svn.exe`，其他平台使用 `PATH` 里的 `svn`。

2. **不再切换客户端**。0.3.0 曾把 Cygwin 版 `svn` 加进候选，并在原生客户端报 `W155010` 这类寻址失败时换过去重试。这条重试路径已删除：配置或找到的是哪个 `svn.exe` 就只用那个，错误原样返回。没有 Cygwin 兜底、没有 SlikSvn/VisualSVN 候选，也不再探测 `where`/`which`。

3. **设置默认值改了**。SVN 可执行文件一栏的默认值从裸名 `svn` 改为空。空值在 Windows 上表示「使用 TortoiseSVN 的默认路径」。升级时，已保存的 `svn` 会被当作空值；你自己填写的绝对路径保持不变。

4. **TortoiseSVN 不在默认位置时**，在插件设置里填写它的 `svn.exe` 绝对路径。TortoiseSVN 仍无法寻址的非 ASCII 文件名属于已接受的限制，插件不会为了绕过它而改用其他客户端。

### 发布附件

- `dist/main.js` - 插件主程序
- `dist/manifest.json` - 插件清单
- `dist/styles.css` - 插件样式
