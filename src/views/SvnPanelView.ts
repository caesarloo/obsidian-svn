import { ItemView, Modal, Notice, TFile, TFolder, WorkspaceLeaf, setIcon } from "obsidian";
import { generateSummaryWithFallback } from "@caesarloo/simple-svn-client";
import { t, type Lang } from "../i18n";
import type { GroupedStatus, ObsidianSvnPlugin, SvnStatusEntry, SvnStatusKind, UpdateEntryStatus, UpdateResult } from "../types";

/**
 * 收集目录分组下所有「未跟踪」条目的路径。
 *
 * svn revert 对未跟踪（unversioned）条目无效，目录层级还原时必须另行删除这些
 * 条目，否则点还原后未跟踪文件仍留在磁盘上（单个文件还原原本就有删除分支，
 * 目录还原漏了这一分支，故在此统一收集）。
 *
 * 返回路径去重后按层级由浅到深排序：父目录先删，其下的子条目随后 stat 不到、
 * 直接跳过即可，不会因「父目录已删」而报错。
 */
export function collectUntrackedPaths(entries: SvnStatusEntry[]): string[] {
  const unique = new Set<string>();
  for (const entry of entries) {
    if (entry.status === "untracked" && entry.path) {
      unique.add(entry.path);
    }
  }

  return [...unique].sort((a, b) => {
    const depthA = a.split("/").length;
    const depthB = b.split("/").length;
    return depthA === depthB ? a.localeCompare(b) : depthA - depthB;
  });
}

/**
 * 把 svn 输出里的条目路径转换成 vault 内的相对路径。
 *
 * `svn status` 输出的是工作副本相对路径，`svn update` 在部分情形下会带
 * `./` 前缀或反斜杠分隔符；vault 的 `getAbstractFileByPath` 只认
 * 「无前导斜杠、正斜杠分隔」的形态，故统一在这里归一。
 */
export function normalizeVaultPath(path: string): string {
  return path
    .replace(/\\/g, "/")
    .replace(/^(\.\/)+/, "")
    .replace(/^\/+/, "");
}

/**
 * svn 的内容探测（`svn add`/`import` 自带）会把含较多 `0x80–0x9F` 字节的文本判成 binary，
 * 并写入这两个属性；留着会让该文件在版本库里按二进制处理——`svn diff` 看不到差异、冲突也合不了。
 */
const BINARY_PROPERTIES = ["svn:mime-type", "svn:executable"];

/**
 * 只对文本类扩展名清理二进制属性。
 *
 * 图片、压缩包这类真二进制文件**需要**保留 svn 写入的 mime-type（`image/png` 等），
 * 一律 propdel 会把它们变成「按文本处理」，反而制造新问题。
 */
const TEXT_EXTENSIONS = new Set([
  "md",
  "markdown",
  "txt",
  "json",
  "yaml",
  "yml",
  "csv",
  "xml",
  "html",
  "htm",
  "js",
  "mjs",
  "cjs",
  "ts",
  "tsx",
  "css",
  "scss",
  "sh",
  "ps1",
  "py",
  "ini",
  "toml",
  "log"
]);

function isTextPath(path: string): boolean {
  const match = /\.([A-Za-z0-9]+)$/.exec(path);
  return match ? TEXT_EXTENSIONS.has(match[1].toLowerCase()) : false;
}

export interface UntrackedRemovalResult {
  /** 实际删除成功的条目数（已不存在的条目不计入） */
  deletedCount: number;
  /** 删除抛错的条目路径 */
  failedPaths: string[];
}

/**
 * 按 collectUntrackedPaths 的顺序删除未跟踪条目。单个条目失败不中断其余条目。
 * `removePath` 由调用方注入（视图里是 vault 文件删除），便于单元测试。
 */
export async function removeUntrackedEntries(
  entries: SvnStatusEntry[],
  removePath: (path: string) => Promise<boolean>
): Promise<UntrackedRemovalResult> {
  const result: UntrackedRemovalResult = { deletedCount: 0, failedPaths: [] };

  for (const path of collectUntrackedPaths(entries)) {
    try {
      if (await removePath(path)) {
        result.deletedCount += 1;
      }
    } catch {
      result.failedPaths.push(path);
    }
  }

  return result;
}

function getStatusLabel(status: SvnStatusKind, lang: Lang): string {
  const labels: Record<string, string> = {
    added: t("status.added", lang),
    modified: t("status.modified", lang),
    deleted: t("status.deleted", lang),
    conflict: t("status.conflict", lang),
    untracked: t("status.untracked", lang),
    missing: t("status.missing", lang),
  };
  return labels[status] || status;
}

export class SvnPanelView extends ItemView {
  private entries: SvnStatusEntry[] = [];
  private staged = new Set<string>();
  private collapsedFolders = new Set<string>();
  private commitMessage = "";
  private updateResult: UpdateResult | null = null;
  private autoRefreshTimer: number | null = null;
  private autoRefreshInProgress = false;

  private statusTreeEl: HTMLDivElement | null = null;
  private commitInputEl: HTMLTextAreaElement | null = null;
  private conflictPanelEl: HTMLDivElement | null = null;
  private updateFeedbackEl: HTMLDivElement | null = null;
  private updateContentEl: HTMLDivElement | null = null;
  private loadingEl: HTMLDivElement | null = null;

  constructor(leaf: WorkspaceLeaf, private readonly plugin: ObsidianSvnPlugin) {
    super(leaf);
  }

  private get lang(): Lang {
    return this.plugin.settings.language;
  }

  getViewType(): string {
    return "obsidian-svn-panel";
  }

  getDisplayText(): string {
    return "Vault svn";
  }

  getIcon(): string {
    return "vault-svn";
  }

  async onOpen(): Promise<void> {
    this.renderLayout();
    this.configureAutoRefresh();
    await this.refreshStatus(false);
  }

  async onClose(): Promise<void> {
    this.clearAutoRefreshTimer();
  }

  updateAutoRefreshTimer(): void {
    this.configureAutoRefresh();
  }

  async refreshStatus(showNotice: boolean): Promise<void> {
    try {
      this.showLoading(t("panel.refreshing", this.lang));
      this.plugin.debugLog("[Vault SVN] 开始刷新状态", { showNotice });
      const client = this.plugin.getSvnClient();
      await client.ensureAvailable();
      const entries = await client.status();
      this.entries = entries;
      this.staged.forEach((path) => {
        if (!entries.find((item) => item.path === path)) {
          this.staged.delete(path);
        }
      });
      this.renderStatusTree();
      this.renderConflicts();
      this.plugin.debugLog("[Vault SVN] 刷新状态成功", { entryCount: entries.length });
      if (showNotice) {
        new Notice(t("panel.refreshSuccess", this.lang, { count: entries.length }));
      }
    } catch (error) {
      const err = error as Error;
      console.error("[Vault SVN] 刷新状态失败", {
        message: err.message,
        stack: err.stack,
        error
      });
      new Notice(t("panel.refreshFailed", this.lang, { msg: (error as Error).message }));
    } finally {
      this.hideLoading();
    }
  }

  async updateWorkingCopy(): Promise<void> {
    try {
      this.showLoading(t("panel.updating", this.lang));
      this.plugin.debugLog("[Vault SVN] 开始更新工作副本");
      const client = this.plugin.getSvnClient();
      const result = await client.update();
      this.updateResult = result;
      this.plugin.debugLog("[Vault SVN] 更新工作副本成功", {
        entryCount: result.entries.length,
        summary: result.summary
      });
      new Notice(t("panel.updateSuccess", this.lang, { count: result.summary.total }));
      this.renderUpdateFeedback();
      this.showUpdateFeedback();
      await this.refreshStatus(false);
      if (this.entries.some((entry) => entry.status === "conflict")) {
        new Notice(t("panel.conflictDetected", this.lang));
      }
    } catch (error) {
      const err = error as Error;
      console.error("[Vault SVN] 更新工作副本失败", {
        message: err.message,
        stack: err.stack,
        error
      });
      new Notice(t("panel.updateFailed", this.lang, { msg: (error as Error).message }));
    } finally {
      this.hideLoading();
    }
  }

  async generateSummary(): Promise<void> {
    try {
      this.showLoading(t("panel.summaryGenerating", this.lang));
      const selected = this.entries.filter((entry) => this.staged.has(entry.path));
      const source = selected.length ? selected : this.entries;
      const client = this.plugin.getSvnClient();
      const summary = await generateSummaryWithFallback(source, async (entry) => {
        const diffStatus = entry.status === "added" || entry.status === "modified" || entry.status === "deleted" ? entry.status : undefined;
        const diff = await client.diff(entry.path, false, diffStatus);
        return diff.lines.map((line) => ({ content: line.content, type: line.type }));
      });
      this.commitMessage = summary;
      if (this.commitInputEl) {
        this.commitInputEl.value = summary;
      }
      new Notice(t("panel.summaryFilled", this.lang));
    } catch {
      new Notice(t("panel.summaryFailed", this.lang));
    } finally {
      this.hideLoading();
    }
  }

  async submitCommit(): Promise<void> {
    const stagedPaths = [...this.staged];
    if (!stagedPaths.length) {
      new Notice(t("panel.commitNoFiles", this.lang));
      return;
    }

    const message = this.commitInputEl?.value.trim() || this.commitMessage.trim();
    if (!message) {
      new Notice(t("panel.commitNoMessage", this.lang));
      return;
    }

    try {
      this.showLoading(t("panel.committing", this.lang));
      const client = this.plugin.getSvnClient();
      const map = new Map(this.entries.map((entry) => [entry.path, entry]));
      this.plugin.debugLog("[Vault SVN] 开始提交", {
        stagedCount: stagedPaths.length,
        stagedPaths,
        messageLength: message.length,
        messagePreview: message.slice(0, 200)
      });

      const untracked = stagedPaths.filter((path) => map.get(path)?.status === "untracked");
      if (untracked.length) {
        this.plugin.debugLog("[Vault SVN] 提交前自动 add", { untracked });
        await this.addUntracked(untracked);
      }

      const missing = stagedPaths.filter((path) => map.get(path)?.status === "missing");
      if (missing.length) {
        this.plugin.debugLog("[Vault SVN] 提交前自动 delete", { missing });
        await client.delete(missing);
      }

      const commitOutput = await client.commit(stagedPaths, message);
      this.plugin.debugLog("[Vault SVN] 提交成功", {
        stagedCount: stagedPaths.length,
        outputSample: commitOutput.slice(0, 500)
      });
      this.staged.clear();
      this.commitMessage = "";
      if (this.commitInputEl) {
        this.commitInputEl.value = "";
      }
      new Notice(t("panel.commitSuccess", this.lang));
      await this.refreshStatus(false);
      if (this.entries.some((entry) => entry.status === "conflict")) {
        new Notice(t("panel.commitAfterConflict", this.lang));
      }
    } catch (error) {
      this.plugin.debugLog("[Vault SVN] 提交失败", {
        message: (error as Error).message,
        stagedCount: stagedPaths.length,
        stagedPaths
      });
      // 调试日志默认关闭时也要能事后排查：完整错误无条件进控制台（Ctrl+Shift+I 可见）
      console.error("[Vault SVN] 提交失败", error);
      new Notice(t("panel.commitFailed", this.lang, { msg: (error as Error).message }));
    } finally {
      this.hideLoading();
    }
  }

  /**
   * 把未纳入版本控制的条目加入版本控制（2026-12-08 起，依赖 simple-svn-client 0.3.0）。
   *
   * 直接 `svn add` 在 Windows 上会撞两道互相独立的坎（成因见 llm-wiki 的
   * `Obsidian插件/concepts/vault-svn提交新文件失败`）：
   * ① 原生 svn 客户端按本地代码页解析命令行参数，含中文的**路径参数**会被破坏（W155010）；
   * ② 本机 auto-props 的 `*.md = svn:eol-style=LF` 与 svn 的二进制探测撞车——中文 UTF-8
   *    文本被判成 binary，`svn:eol-style` 设不上，add 中止。
   *
   * 所以先按「目录分组（cwd 进目录、只传文件名）+ 跳过 auto-props」加；若仍失败
   * （例如文件名本身含非 ASCII），退回普通 add 并补加父目录——不比旧版差。
   * 成功后清掉内容探测写入的二进制属性，否则这些文本在库里会按二进制存着。
   */
  private async addUntracked(paths: string[]): Promise<void> {
    const client = this.plugin.getSvnClient();
    try {
      await client.add(paths, { splitByDirectory: true, noAutoProps: true });
    } catch (error) {
      this.plugin.debugLog("[Vault SVN] 分组 add 失败，改用普通 add 重试", {
        message: (error as Error).message
      });
      await client.add(paths, { noAutoProps: true, parents: true });
    }

    const textPaths = paths.filter(isTextPath);
    if (textPaths.length) {
      await client.removeProperties(textPaths, BINARY_PROPERTIES);
    }
  }

  private renderLayout(): void {
    const root = this.containerEl.children[1] as HTMLElement;
    root.empty();
    root.addClass("svn-plugin-root");

    // 加载状态指示器
    this.loadingEl = root.createDiv({ cls: "svn-loading-overlay is-hidden" });

    this.loadingEl.createDiv({ cls: "svn-loading-spinner" });
    this.loadingEl.createDiv({ cls: "svn-loading-text", text: t("loading.default", this.lang) });

    const appGrid = root.createDiv({ cls: "svn-app-grid" });

    const sidePanel = appGrid.createDiv({ cls: "svn-panel" });
    sidePanel.createDiv({ cls: "svn-brand", text: t("panel.title", this.lang) });
    sidePanel.createDiv({ cls: "svn-section-title", text: t("panel.quickActions", this.lang) });
    const actionGrid = sidePanel.createDiv({ cls: "svn-actions-grid" });

    this.createIconButton(actionGrid, "arrow-down-to-line", t("panel.update", this.lang), () => void this.updateWorkingCopy());
    this.createIconButton(actionGrid, "refresh-cw", t("panel.status", this.lang), () => void this.refreshStatus(true));
    this.createIconButton(actionGrid, "sparkles", t("panel.generateSummary", this.lang), () => void this.generateSummary());
    this.createIconButton(actionGrid, "upload", t("panel.commit", this.lang), () => void this.submitCommit());

    const contentPanel = appGrid.createDiv({ cls: "svn-panel" });
    contentPanel.createDiv({ cls: "svn-section-title", text: t("panel.commit", this.lang) });
    const commitBox = contentPanel.createDiv({ cls: "svn-commit-box" });
    this.commitInputEl = commitBox.createEl("textarea", {
      attr: { placeholder: t("panel.commitPlaceholder", this.lang) }
    });
    this.commitInputEl.addEventListener("input", () => {
      this.commitMessage = this.commitInputEl?.value ?? "";
    });
    commitBox.createDiv({
      cls: "svn-helper-text",
      text: t("panel.commitHelper", this.lang)
    });

    contentPanel.createDiv({ cls: "svn-section-title", text: t("panel.changedFiles", this.lang) });
    this.statusTreeEl = contentPanel.createDiv({ cls: "svn-status-tree" });

    this.conflictPanelEl = appGrid.createDiv({ cls: "svn-panel svn-conflict-panel" });
    this.renderConflicts();

    this.updateFeedbackEl = appGrid.createDiv({ cls: "svn-panel svn-update-feedback is-hidden" });
    const updateHeader = this.updateFeedbackEl.createDiv({ cls: "svn-panel-header" });
    updateHeader.createDiv({ cls: "svn-panel-title", text: t("update.feedbackTitle", this.lang) });
    const updateClose = updateHeader.createEl("button", { cls: "svn-btn", text: t("update.feedbackClose", this.lang), attr: { "aria-label": t("update.feedbackClose", this.lang) } });
    updateClose.addEventListener("click", () => this.hideUpdateFeedback());
    this.updateContentEl = this.updateFeedbackEl.createDiv({ cls: "svn-update-content" });
    this.updateContentEl.createDiv({ cls: "svn-helper-text", text: t("update.feedbackDesc", this.lang) });
  }

  private configureAutoRefresh(): void {
    this.clearAutoRefreshTimer();

    const intervalSeconds = this.plugin.settings.autoRefreshInterval;
    if (!intervalSeconds || intervalSeconds <= 0) {
      return;
    }

    this.autoRefreshTimer = window.setInterval(() => {
      if (this.autoRefreshInProgress) {
        return;
      }

      this.autoRefreshInProgress = true;
      void this.refreshStatus(false).finally(() => {
        this.autoRefreshInProgress = false;
      });
    }, intervalSeconds * 1000);
  }

  private clearAutoRefreshTimer(): void {
    if (this.autoRefreshTimer === null) {
      return;
    }
    window.clearInterval(this.autoRefreshTimer);
    this.autoRefreshTimer = null;
  }

  private renderStatusTree(): void {
    if (!this.statusTreeEl) {
      return;
    }

    this.statusTreeEl.empty();
    this.statusTreeEl.addClass("svn-status-tree-scroll");

    const grouped = this.groupEntries(this.entries);

    grouped.folders.forEach((items, folder) => {
      const folderRow = this.statusTreeEl!.createDiv({ cls: "svn-folder-block" });
      const folderHeader = folderRow.createDiv({ cls: "svn-tree-row svn-tree-folder" });

      const toggle = folderHeader.createEl("button", { cls: "svn-mini-btn", attr: { "aria-label": folder } });
      const collapsed = this.collapsedFolders.has(folder);
      toggle.setText(collapsed ? "+" : "-");
      toggle.addEventListener("click", () => {
        if (this.collapsedFolders.has(folder)) {
          this.collapsedFolders.delete(folder);
        } else {
          this.collapsedFolders.add(folder);
        }
        this.renderStatusTree();
      });

      folderHeader.createDiv({ cls: "svn-tree-label", text: folder });
      const folderActions = folderHeader.createDiv({ cls: "svn-tree-actions" });
      this.createMiniIcon(folderActions, this.areAllStaged(items) ? "minus" : "plus", this.areAllStaged(items) ? t("panel.unstage", this.lang) : t("panel.stage", this.lang), () => {
        const shouldStage = !this.areAllStaged(items);
        items.forEach((item) => this.toggleStage(item.path, shouldStage));
        this.renderStatusTree();
      });
      this.createMiniIcon(folderActions, "refresh-ccw", t("panel.revert", this.lang), () => void this.revertFolder(folder, items));

      if (!this.collapsedFolders.has(folder)) {
        const children = folderRow.createDiv({ cls: "svn-tree-children" });
        items.forEach((entry) => this.renderFileRow(children, entry));
      }
    });

    grouped.rootFiles.forEach((entry) => this.renderFileRow(this.statusTreeEl!, entry));

    if (!grouped.folders.size && !grouped.rootFiles.length) {
      this.statusTreeEl.createDiv({ cls: "svn-helper-text", text: t("panel.noChanges", this.lang) });
    }
  }

  private renderFileRow(container: HTMLElement, entry: SvnStatusEntry): void {
    const row = container.createDiv({ cls: "svn-tree-row svn-tree-file" });
    const labelBtn = row.createEl("button", {
      cls: "svn-tree-label svn-tree-link-btn",
      text: entry.fileName,
      attr: {
        title: entry.path,
        "aria-label": entry.path
      }
    });
    labelBtn.addEventListener("click", () => void this.showFileDiff(entry.path, false, false, entry.status));

    row.createSpan({ cls: `svn-tag svn-tag-${entry.status}`, text: getStatusLabel(entry.status, this.lang) });
    if (this.staged.has(entry.path)) {
      row.createSpan({ cls: "svn-tag svn-tag-staged", text: t("status.staged", this.lang) });
    }

    const actions = row.createDiv({ cls: "svn-tree-actions" });
    this.createMiniIcon(actions, "file-text", t("panel.openFile", this.lang), () => void this.openFileInEditor(entry.path));
    const isStaged = this.staged.has(entry.path);
    this.createMiniIcon(actions, isStaged ? "minus" : "plus", isStaged ? t("panel.unstage", this.lang) : t("panel.stage", this.lang), () => {
      this.toggleStage(entry.path, !isStaged);
      this.renderStatusTree();
    });
    this.createMiniIcon(actions, "refresh-ccw", t("panel.revert", this.lang), () => void this.revertFile(entry.path, entry.status));
  }

  private renderConflicts(): void {
    if (!this.conflictPanelEl) {
      return;
    }

    this.conflictPanelEl.empty();
    const conflicts = this.entries.filter((entry) => entry.status === "conflict");
    if (!conflicts.length) {
      this.conflictPanelEl.removeClass("is-visible");
      return;
    }

    this.conflictPanelEl.addClass("is-visible");
    this.conflictPanelEl.createDiv({ cls: "svn-section-title", text: t("conflict.title", this.lang) });

    const steps = this.conflictPanelEl.createDiv({ cls: "svn-conflict-steps" });
    steps.createDiv({ text: t("conflict.step1", this.lang) });
    steps.createDiv({ text: t("conflict.step2", this.lang) });
    steps.createDiv({ text: t("conflict.step3", this.lang) });

    const list = this.conflictPanelEl.createDiv({ cls: "svn-conflict-list" });
    conflicts.forEach((item) => {
      list.createDiv({ text: `• ${item.path}` });
    });

    const resolveBtn = this.conflictPanelEl.createEl("button", { cls: "svn-btn", text: t("conflict.resolveBtn", this.lang) });
    resolveBtn.addEventListener("click", () => void this.resolveConflicts(conflicts.map((item) => item.path)));
  }

  private groupEntries(entries: SvnStatusEntry[]): GroupedStatus {
    const rootFiles: SvnStatusEntry[] = [];
    const folders = new Map<string, SvnStatusEntry[]>();

    for (const entry of entries) {
      if (!entry.folderPath) {
        rootFiles.push(entry);
        continue;
      }

      const current = folders.get(entry.folderPath) ?? [];
      current.push(entry);
      folders.set(entry.folderPath, current);
    }

    folders.forEach((value) => {
      value.sort((a, b) => a.fileName.localeCompare(b.fileName));
    });

    rootFiles.sort((a, b) => a.fileName.localeCompare(b.fileName));
    return { rootFiles, folders: new Map([...folders.entries()].sort(([a], [b]) => a.localeCompare(b))) };
  }

  private toggleStage(path: string, staged: boolean): void {
    if (staged) {
      this.staged.add(path);
      return;
    }
    this.staged.delete(path);
  }

  private areAllStaged(entries: SvnStatusEntry[]): boolean {
    return entries.length > 0 && entries.every((entry) => this.staged.has(entry.path));
  }

  private async revertFolder(folder: string, entries: SvnStatusEntry[]): Promise<void> {
    const confirmed = await this.openConfirmModal(
      t("confirm.revertFolderTitle", this.lang),
      t("confirm.revertFolderDesc", this.lang, { folder }),
      t("confirm.revertFolderConfirm", this.lang)
    );
    if (!confirmed) {
      return;
    }

    const finalConfirmed = await this.openConfirmModal(
      t("confirm.revertFolderSecondTitle", this.lang),
      t("confirm.revertFolderSecondDesc", this.lang),
      t("confirm.revertFolderSecondConfirm", this.lang)
    );
    if (!finalConfirmed) {
      return;
    }

    try {
      this.showLoading(t("panel.reverting", this.lang));
      const client = this.plugin.getSvnClient();

      // svn revert 只对已纳入版本控制的条目生效；未跟踪条目必须走文件删除，
      // 否则目录层级还原后这些文件仍留在磁盘上（与单文件还原行为不一致）。
      const untrackedPaths = collectUntrackedPaths(entries);
      const hasTrackedEntries = entries.some((entry) => entry.status !== "untracked");

      if (hasTrackedEntries) {
        await client.revert([folder], true);
      }

      const removal = untrackedPaths.length
        ? await removeUntrackedEntries(entries, (path) => this.removeUntrackedPath(path))
        : { deletedCount: 0, failedPaths: [] as string[] };
      const { deletedCount, failedPaths } = removal;

      entries.forEach((entry) => this.staged.delete(entry.path));

      if (deletedCount > 0) {
        new Notice(
          t("panel.revertFolderUntrackedDeleted", this.lang, { count: deletedCount, folder })
        );
      }
      if (failedPaths.length) {
        new Notice(
          t("panel.revertFolderUntrackedPartial", this.lang, { paths: failedPaths.join("、") })
        );
      }
      if (hasTrackedEntries || deletedCount > 0) {
        new Notice(t("panel.revertSuccess", this.lang, { path: folder }));
      }
      await this.refreshStatus(false);
    } catch (error) {
      new Notice(t("panel.revertFailed", this.lang, { msg: (error as Error).message }));
    } finally {
      this.hideLoading();
    }
  }

  /**
   * 删除一个未跟踪条目（文件或整个目录）。条目已不存在时返回 false，不视为错误。
   * 目录层级还原与单文件还原共用此方法，保证两条路径的删除行为一致。
   */
  private async removeUntrackedPath(path: string): Promise<boolean> {
    const stat = await this.app.vault.adapter.stat(path);
    if (!stat) {
      return false;
    }

    if (stat.type === "folder") {
      await this.app.vault.adapter.rmdir(path, true);
    } else {
      await this.app.vault.adapter.remove(path);
    }

    return true;
  }

  private async revertFile(path: string, status?: SvnStatusKind): Promise<void> {
    try {
      this.showLoading(t("panel.reverting", this.lang));

      if (status === "untracked") {
        const removed = await this.removeUntrackedPath(path);

        this.staged.delete(path);
        if (removed) {
          new Notice(t("panel.revertUntrackedDeleted", this.lang, { path }));
        } else {
          new Notice(path);
        }
        await this.refreshStatus(false);
        return;
      }

      const client = this.plugin.getSvnClient();
      await client.revert([path]);
      this.staged.delete(path);
      new Notice(t("panel.revertSuccess", this.lang, { path }));
      await this.refreshStatus(false);
    } catch (error) {
      new Notice(t("panel.revertFailed", this.lang, { msg: (error as Error).message }));
    } finally {
      this.hideLoading();
    }
  }

  private async resolveConflicts(paths: string[]): Promise<void> {
    try {
      this.showLoading(t("panel.resolving", this.lang));
      const client = this.plugin.getSvnClient();
      await client.resolve(paths);
      new Notice(t("panel.resolveSuccess", this.lang));
      await this.refreshStatus(false);
    } catch (error) {
      new Notice(t("panel.resolveFailed", this.lang, { msg: (error as Error).message }));
    } finally {
      this.hideLoading();
    }
  }

  private async showFileDiff(
    path: string,
    keepUpdatePanel = false,
    compareWithPrevious = false,
    updateStatus?: SvnStatusKind | UpdateEntryStatus
  ): Promise<void> {
    if (updateStatus === "deleted") {
      new Notice(t("panel.cannotOpenDiff", this.lang));
      return;
    }

    const diffStatus =
      updateStatus === "added" || updateStatus === "modified" || updateStatus === "unchanged"
        ? updateStatus
        : undefined;

    try {
      this.plugin.debugLog("[Vault SVN] 准备显示文件差异", {
        path,
        keepUpdatePanel,
        compareWithPrevious,
        updateStatus
      });
      this.showLoading(t("panel.summaryGenerating", this.lang));
      const client = this.plugin.getSvnClient();
      const diff = await client.diff(path, compareWithPrevious, diffStatus);
      this.plugin.debugLog("[Vault SVN] 文件差异获取成功", {
        path,
        compareMode: diff.compareMode,
        lineCount: diff.lines.length
      });
      await this.plugin.openDiffInEditor(diff);
      this.plugin.debugLog("[Vault SVN] 文件差异已请求打开", { path });
      if (!keepUpdatePanel) {
        this.hideUpdateFeedback();
      }
    } catch (error) {
      this.plugin.debugLog("[Vault SVN] 文件差异打开失败", {
        path,
        error: (error as Error).message
      });
      new Notice(t("panel.cannotOpenDiff", this.lang));
    } finally {
      this.hideLoading();
    }
  }

  private async openFileInEditor(path: string): Promise<void> {
    const normalizedPath = normalizeVaultPath(path);
    const file = this.app.vault.getAbstractFileByPath(normalizedPath);

    if (file instanceof TFile) {
      const leaf = this.app.workspace.getLeaf("tab");
      if (leaf) {
        await leaf.openFile(file);
        await this.app.workspace.revealLeaf(leaf);
      }
      return;
    }

    if (file instanceof TFolder) {
      new Notice(t("panel.cannotOpenFolder", this.lang, { path: normalizedPath }));
      return;
    }

    // 常见于 deleted / missing 条目：svn 有记录但磁盘上已没有这个文件。
    new Notice(t("panel.fileNotFound", this.lang, { path: normalizedPath }));
  }

  private renderUpdateFeedback(): void {
    if (!this.updateFeedbackEl || !this.updateResult || !this.updateContentEl) {
      return;
    }

    this.updateContentEl.empty();

    const summaryEl = this.updateContentEl.createDiv({ cls: "svn-update-summary" });
    summaryEl.createDiv({ text: t("panel.updateSuccess", this.lang, { count: this.updateResult.summary.total }) });
    summaryEl.createDiv({ text: `+${this.updateResult.summary.added} ~${this.updateResult.summary.modified} -${this.updateResult.summary.deleted}` });

    const listEl = this.updateContentEl.createDiv({ cls: "svn-update-list svn-virtual-scroll" });

    this.updateResult.entries.forEach((entry) => {
      const entryEl = listEl.createDiv({ cls: "svn-update-entry" });
      const fileLabel = entryEl.createEl("button", {
        cls: "svn-update-link-btn",
        text: entry.path,
        attr: { "aria-label": entry.path }
      });
      if (entry.status === "added") {
        fileLabel.addEventListener("click", () => void this.openFileInEditor(entry.path));
      } else {
        fileLabel.addEventListener("click", () => void this.showFileDiff(entry.path, true, true, entry.status));
      }

      const actions = entryEl.createDiv({ cls: "svn-tree-actions" });
      actions.createSpan({ cls: `svn-tag svn-tag-${entry.status}`, text: getStatusLabel(entry.status as SvnStatusKind, this.lang) || entry.status });
      this.createMiniIcon(actions, "file-text", t("panel.openFile", this.lang), () => void this.openFileInEditor(entry.path));
    });

    if (!this.updateResult.entries.length) {
      listEl.createDiv({ cls: "svn-helper-text", text: t("panel.noChanges", this.lang) });
    }
  }

  private createIconButton(container: HTMLElement, icon: string, title: string, onClick: () => void, primary = false): void {
    const button = container.createEl("button", { cls: `svn-icon-btn${primary ? " is-primary" : ""}`, attr: { title } });
    setIcon(button, icon);
    button.addEventListener("click", onClick);
  }

  private createMiniIcon(container: HTMLElement, icon: string, title: string, onClick: () => void): void {
    const button = container.createEl("button", { cls: "svn-mini-btn", attr: { title } });
    // 使用文本代替图标，确保显示正常（见 styles.css 中 .svn-mini-btn 的 padding 说明）
    if (icon === "plus") {
      button.setText("+");
    } else if (icon === "minus") {
      button.setText("-");
    } else if (icon === "refresh-ccw") {
      button.setText("↺");
    } else if (icon === "file-text") {
      button.setText("↗");
    } else {
      setIcon(button, icon);
    }
    button.addEventListener("click", onClick);
  }

  private showUpdateFeedback(): void {
    this.updateFeedbackEl?.removeClass("is-hidden");
  }

  private hideUpdateFeedback(): void {
    this.updateFeedbackEl?.addClass("is-hidden");
  }

  private showLoading(text?: string): void {
    if (this.loadingEl) {
      const loadingText = this.loadingEl.querySelector(".svn-loading-text");
      if (loadingText) {
        loadingText.textContent = text ?? t("loading.default", this.lang);
      }
      this.loadingEl.removeClass("is-hidden");
    }
  }

  private hideLoading(): void {
    if (this.loadingEl) {
      this.loadingEl.addClass("is-hidden");
    }
  }

  private async openConfirmModal(title: string, message: string, confirmText: string): Promise<boolean> {
    return await new Promise((resolve) => {
      const modal = new Modal(this.app);
      let resolved = false;

      modal.titleEl.setText(title);
      modal.contentEl.createDiv({ cls: "svn-helper-text", text: message });

      const actionRow = modal.contentEl.createDiv({ cls: "svn-modal-actions" });
      const cancelBtn = actionRow.createEl("button", { cls: "svn-btn", text: "Cancel" });
      cancelBtn.addEventListener("click", () => {
        resolved = true;
        resolve(false);
        modal.close();
      });

      const confirmBtn = actionRow.createEl("button", { cls: "svn-btn is-primary", text: confirmText });
      confirmBtn.addEventListener("click", () => {
        resolved = true;
        resolve(true);
        modal.close();
      });

      modal.onClose = () => {
        if (!resolved) {
          resolve(false);
        }
      };

      modal.open();
    });
  }
}
