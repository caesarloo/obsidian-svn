# Vault SVN v1.3.6

[English](#english) | [中文](#chinese)

---

## English

**Release Date:** 2026-12-08

### Update

Update feedback now shows Chinese file names correctly.

1. **Upgraded `@caesarloo/simple-svn-client` to 0.3.1**, which fixes a decoding mistake that only shows up on **short output**. The decoder used to decide "is this UTF-8 with a few broken bytes, or GBK?" by comparing the number of replacement characters against the **total byte count**. When `svn update` touches only one file, the output is about 66 bytes — mostly ASCII — so the ratio fell under the threshold and the Chinese path was decoded as UTF-8, producing `�����ܱ�` instead of `工作周报`. The ratio is now computed against the number of high bytes (≥ 0x80), so GBK output is decoded as GBK regardless of how short it is.

2. **Scope:** this affects every single-encoding output — the update feedback list, commit feedback (`Sending …`), and error text. The diff view is unaffected (it already decodes line by line since 0.2.1). It also explains a long-standing oddity: **updating one file could garble the name while updating many looked fine**, because more Chinese text raises the ratio above the old threshold.

3. **Display only.** File contents, commit results and the repository are untouched by this bug.

### Release Assets

- `dist/main.js` - Plugin main program
- `dist/manifest.json` - Plugin manifest
- `dist/styles.css` - Plugin styles

---

## Chinese / 中文

**发布日期：** 2026-12-08

### 版本更新

更新反馈里的中文文件名不再乱码。

1. **升级 `@caesarloo/simple-svn-client` 到 0.3.1**，修掉一处只在**短输出**上出现的解码误判。解码器原先用「替换符数 ÷ **输出总字节数**」来判断一份输出是「UTF-8 夹少量坏字节」还是「GBK」。当 `svn update` 只涉及 1 个文件时，输出约 66 字节、以 ASCII 为主，比例落到阈值以下，于是中文路径被当成 UTF-8 解码，显示成 `�����ܱ�`。现改为按**高位字节数（≥ 0x80）**算比例：GBK 输出无论多短都按 GBK 解。

2. **影响范围**：所有单族编码输出——更新反馈列表、提交反馈（`Sending …` 那几行）、错误文本；diff 视图不受影响（0.2.1 起已按行分流）。这也解释了一个长期奇怪的现象：**更新 1 个文件时名字乱码、更新很多个反而正常**，因为中文字越多、比例越高就越容易超过旧阈值。

3. **只是显示问题**：文件内容、提交结果与版本库都不受这个缺陷影响。

### 发布附件

- `dist/main.js` - 插件主程序
- `dist/manifest.json` - 插件清单
- `dist/styles.css` - 插件样式
