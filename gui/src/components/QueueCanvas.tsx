import { useEffect, useMemo, useRef, useState } from "react";
import { ConflictMode, LayoutMode, LiveCounts, Settings, Summary, Task } from "../types";
import { basename, CSS_MASK_SUPPORTED, humanBytes } from "../utils";
import {
  ChevronDownIcon,
  EyeIcon,
  FolderIcon,
  KeyIcon,
  LockIcon,
  PlusIcon,
  RefreshIcon,
  TrashIcon,
  UploadIcon,
  XIcon,
} from "./Icons";
import { TaskRow } from "./TaskRow";

type QueueFilter = "all" | "queued" | "running" | "done" | "issue";
type PopoverKind = "pw" | "output" | null;

interface QueueCanvasProps {
  tasks: Task[];
  queuedTasks: Task[];
  retryableTasks: Task[];
  running: boolean;
  paused: boolean;
  password: string;
  rememberPassword: boolean;
  passwordCount: number;
  settings: Settings;
  autoStart: boolean;
  summary: Summary | null;
  counts: LiveCounts;
  batchProgress: { percent: number; known: boolean };
  activity: string;
  skipNotice: string[] | null;
  onPasswordChange: (value: string) => void;
  onRememberPasswordChange: (checked: boolean) => void;
  onAutoStartChange: (enabled: boolean) => void;
  onSettingsPatch: (patch: Partial<Settings>) => void;
  onPickOutputDir: () => Promise<void>;
  onOpenPasswords: () => void;
  onOpenSettings: () => void;
  onPickInput: (mode: "files" | "folder") => void;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onCancel: () => void;
  onRetryFailed: () => void;
  onClearList: () => void;
  onForgetProcessed: () => Promise<void>;
  onDismissSkipNotice: () => void;
  onReextractAllSkipped: (keys: string[]) => void;
  onRetryOne: (path: string) => void;
  onRetryWithPassword: (path: string, password: string, remember: boolean) => void;
  onReextractOne: (path: string) => void;
  onReveal: (path: string) => void;
  onInspect: (path: string) => void;
  onRemoveTask: (key: string) => void;
  onToggleWarnings: (key: string) => void;
}

export function QueueCanvas({
  tasks,
  queuedTasks,
  retryableTasks,
  running,
  paused,
  password,
  rememberPassword,
  passwordCount,
  settings,
  autoStart,
  summary,
  counts,
  batchProgress,
  activity,
  skipNotice,
  onPasswordChange,
  onRememberPasswordChange,
  onAutoStartChange,
  onSettingsPatch,
  onPickOutputDir,
  onOpenPasswords,
  onOpenSettings,
  onPickInput,
  onStart,
  onPause,
  onResume,
  onCancel,
  onRetryFailed,
  onClearList,
  onForgetProcessed,
  onDismissSkipNotice,
  onReextractAllSkipped,
  onRetryOne,
  onRetryWithPassword,
  onReextractOne,
  onReveal,
  onInspect,
  onRemoveTask,
  onToggleWarnings,
}: QueueCanvasProps) {
  const [filter, setFilter] = useState<QueueFilter>("all");
  const [popover, setPopover] = useState<PopoverKind>(null);
  const [showPw, setShowPw] = useState(false);

  const popoverHostRef = useRef<HTMLDivElement | null>(null);
  const pwInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!popover) return;
    const onPointerDown = (event: MouseEvent) => {
      if (popoverHostRef.current && !popoverHostRef.current.contains(event.target as Node)) {
        setPopover(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setPopover(null);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [popover]);

  useEffect(() => {
    if (popover === "pw") {
      pwInputRef.current?.focus();
    }
  }, [popover]);

  const bucketCounts = useMemo(() => {
    let queued = 0;
    let active = 0;
    let done = 0;
    let issue = 0;
    for (const task of tasks) {
      if (task.phase === "queued") queued += 1;
      else if (task.phase === "running") active += 1;
      else {
        done += 1;
        if (task.status === "failed" || task.status === "needs_password") issue += 1;
      }
    }
    return { all: tasks.length, queued, running: active, done, issue };
  }, [tasks]);

  const activeFilter: QueueFilter = filter !== "all" && bucketCounts[filter] === 0 ? "all" : filter;

  const visibleTasks = useMemo(() => {
    switch (activeFilter) {
      case "queued":
        return tasks.filter((t) => t.phase === "queued");
      case "running":
        return tasks.filter((t) => t.phase === "running");
      case "done":
        return tasks.filter((t) => t.phase === "done");
      case "issue":
        return tasks.filter(
          (t) => t.phase === "done" && (t.status === "failed" || t.status === "needs_password"),
        );
      default:
        return tasks;
    }
  }, [tasks, activeFilter]);

  const queuedSize = useMemo(
    () => queuedTasks.reduce((acc, t) => acc + (t.size ?? 0), 0),
    [queuedTasks],
  );

  const outputShortLabel = settings.outputRoot ? basename(settings.outputRoot) : "原文件目录";

  function renderOutputPopover() {
    return (
      <div className="dock-popover output-popover" role="dialog" aria-label="快速输出设置">
        <div className="popover-head">
          <span className="popover-title">输出与规则</span>
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setPopover(null);
              onOpenSettings();
            }}
          >
            全部设置…
          </button>
        </div>

        <div className="popover-field">
          <span className="popover-label">解压位置</span>
          <div className="popover-path" title={settings.outputRoot ?? "原压缩包所在目录"}>
            {settings.outputRoot || "默认：解压到原压缩包所在目录"}
          </div>
          <div className="btn-group">
            <button
              type="button"
              className="btn-soft sm"
              disabled={running}
              onClick={() => void onPickOutputDir()}
            >
              选择目录…
            </button>
            {settings.outputRoot ? (
              <button
                type="button"
                className="btn-ghost sm"
                disabled={running}
                onClick={() => onSettingsPatch({ outputRoot: null })}
              >
                恢复原目录
              </button>
            ) : null}
          </div>
        </div>

        <div className="popover-grid2">
          <label className="popover-field">
            <span className="popover-label">目录结构</span>
            <select
              className="select-clean sm"
              value={settings.layout}
              disabled={running}
              onChange={(e) => onSettingsPatch({ layout: e.target.value as LayoutMode })}
            >
              <option value="smart">智能展开</option>
              <option value="folder">总是建文件夹</option>
              <option value="direct">直接解到根目录</option>
            </select>
          </label>
          <label className="popover-field">
            <span className="popover-label">文件冲突</span>
            <select
              className="select-clean sm"
              value={settings.conflict}
              disabled={running}
              onChange={(e) => onSettingsPatch({ conflict: e.target.value as ConflictMode })}
            >
              <option value="rename">自动重命名</option>
              <option value="skip">跳过已存在</option>
              <option value="overwrite">直接覆盖</option>
            </select>
          </label>
        </div>

        <label className="popover-switch">
          <span>拖入文件后自动开始</span>
          <span className={"switch sm" + (autoStart ? " on" : "")}>
            <input
              type="checkbox"
              checked={autoStart}
              onChange={(e) => onAutoStartChange(e.target.checked)}
            />
            <span className="thumb" />
          </span>
        </label>
      </div>
    );
  }

  /* ==================== 空态：极致单画布拖放区 ==================== */
  if (tasks.length === 0) {
    return (
      <div className="canvas empty-state">
        <div className="empty-center">
          <div className="empty-emblem">
            <UploadIcon size={28} />
          </div>
          <h1 className="empty-title">拖入压缩包或文件夹</h1>
          <p className="empty-sub">
            zip · 7z · rar · 分卷 · 伪装包 · 自解压 EXE · .enc · 多层嵌套自动拆解
          </p>
          <div className="empty-actions">
            <button type="button" className="btn-primary" onClick={() => onPickInput("files")}>
              选择文件
            </button>
            <button type="button" className="btn-soft" onClick={() => onPickInput("folder")}>
              选择文件夹
            </button>
          </div>
        </div>

        <div className="empty-foot" ref={popoverHostRef}>
          <div className="popover-anchor">
            {popover === "output" ? renderOutputPopover() : null}
            <button
              type="button"
              className={`meta-pill${popover === "output" ? " active" : ""}`}
              onClick={() => setPopover((cur) => (cur === "output" ? null : "output"))}
              title={settings.outputRoot ?? "原压缩包所在目录"}
            >
              <FolderIcon size={13} />
              <span>输出：{outputShortLabel}</span>
              <ChevronDownIcon size={12} />
            </button>
          </div>

          <button type="button" className="meta-pill" onClick={onOpenPasswords}>
            <KeyIcon size={13} />
            <span>密码库 · {passwordCount}</span>
          </button>

          <label className="meta-pill toggle" title="开启后，拖入或选择文件将立即开始解压">
            <input
              type="checkbox"
              checked={autoStart}
              onChange={(e) => onAutoStartChange(e.target.checked)}
            />
            <span className={`pill-dot${autoStart ? " on" : ""}`} />
            <span>拖入自动开始</span>
          </label>
        </div>
      </div>
    );
  }

  /* ==================== 队列态：简洁任务流 + 底部 Dock ==================== */
  const filterTabs: Array<{ id: QueueFilter; label: string; count: number }> = [
    { id: "all", label: "全部", count: bucketCounts.all },
    { id: "queued", label: "待处理", count: bucketCounts.queued },
    { id: "running", label: "进行中", count: bucketCounts.running },
    { id: "done", label: "已完成", count: bucketCounts.done },
    { id: "issue", label: "异常", count: bucketCounts.issue },
  ];

  return (
    <div className="canvas queue-state">
      {/* 顶部队列操作条 */}
      <div className="queue-bar">
        <div className="filter-pills" role="tablist" aria-label="任务筛选">
          {filterTabs
            .filter((item) => item.id === "all" || item.count > 0)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={activeFilter === item.id}
                className={`filter-pill${activeFilter === item.id ? " active" : ""}${
                  item.id === "issue" ? " issue" : ""
                }`}
                onClick={() => setFilter(item.id)}
              >
                <span>{item.label}</span>
                <span className="filter-count">{item.count}</span>
              </button>
            ))}
        </div>

        <div className="queue-bar-actions">
          <button
            type="button"
            className="btn-ghost sm"
            disabled={running}
            onClick={() => onPickInput("files")}
          >
            <PlusIcon size={13} />
            <span>文件</span>
          </button>
          <button
            type="button"
            className="btn-ghost sm"
            disabled={running}
            onClick={() => onPickInput("folder")}
          >
            <FolderIcon size={13} />
            <span>文件夹</span>
          </button>
          <button
            type="button"
            className="btn-ghost sm danger"
            disabled={running}
            onClick={onClearList}
            title="清空队列"
          >
            <TrashIcon size={13} />
            <span>清空</span>
          </button>
        </div>
      </div>

      {/* 跳过提示条 */}
      {skipNotice ? (
        <div className="banner-warn">
          <span>文件因历史处理记录被跳过，可重新解压或清除记录。</span>
          <div className="btn-group">
            <button
              type="button"
              className="btn-ghost sm"
              disabled={running}
              onClick={() => {
                void onForgetProcessed();
                onDismissSkipNotice();
              }}
            >
              清除记录
            </button>
            <button
              type="button"
              className="btn-primary sm"
              disabled={running}
              onClick={() => onReextractAllSkipped(skipNotice)}
            >
              全部重新解压
            </button>
          </div>
        </div>
      ) : null}

      {/* 批次实时进度条 */}
      {running || summary ? (
        <div className="batch-strip">
          <div className="batch-track">
            <div
              className={`batch-fill${running && !batchProgress.known ? " indeterminate" : ""}`}
              style={
                batchProgress.known || !running ? { width: `${batchProgress.percent}%` } : undefined
              }
            />
          </div>
          <div className="batch-meta">
            <span className="batch-activity" title={activity}>
              {running
                ? paused
                  ? "已暂停 · 等待当前任务完成"
                  : activity || "正在处理队列…"
                : "批次已完成"}
            </span>
            <div className="batch-stats">
              {counts.success > 0 ? <span className="stat-chip ok">成功 {counts.success}</span> : null}
              {counts.skipped > 0 ? <span className="stat-chip">跳过 {counts.skipped}</span> : null}
              {counts.needs_password > 0 ? (
                <span className="stat-chip warn">需密码 {counts.needs_password}</span>
              ) : null}
              {counts.failed > 0 ? <span className="stat-chip bad">失败 {counts.failed}</span> : null}
              {counts.cancelled > 0 ? <span className="stat-chip">取消 {counts.cancelled}</span> : null}
              <span className="batch-numbers">
                {batchProgress.known ? `${batchProgress.percent}% · ` : ""}
                {humanBytes(counts.bytes)}
                {summary ? ` · ${(summary.elapsed_ms / 1000).toFixed(1)}s` : ""}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* 任务列表 */}
      <div className="task-list" role="list">
        {visibleTasks.length === 0 ? (
          <div className="empty-filter">
            <span>当前筛选下没有任务</span>
            <button type="button" className="link-btn" onClick={() => setFilter("all")}>
              查看全部
            </button>
          </div>
        ) : (
          visibleTasks.map((task) => (
            <TaskRow
              key={task.key}
              task={task}
              running={running}
              onRetry={onRetryOne}
              onRetryWithPassword={onRetryWithPassword}
              onReextract={onReextractOne}
              onReveal={onReveal}
              onInspect={onInspect}
              onRemove={onRemoveTask}
              onToggleWarnings={onToggleWarnings}
            />
          ))
        )}
      </div>

      {/* 底部动作栏 Dock */}
      <footer className="action-dock">
        <div className="dock-left" ref={popoverHostRef}>
          {/* 临时密码 Popover */}
          <div className="popover-anchor">
            {popover === "pw" ? (
              <div className="dock-popover pw-popover" role="dialog" aria-label="临时解压密码">
                <div className="popover-head">
                  <span className="popover-title">本次解压密码</span>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => {
                      setPopover(null);
                      onOpenPasswords();
                    }}
                  >
                    密码库 ({passwordCount})
                  </button>
                </div>
                <p className="popover-hint">留空则依次自动尝试密码库中的密码</p>
                <div className="pw-field">
                  <input
                    ref={pwInputRef}
                    id="pw-input"
                    className={"input-clean" + (!showPw && CSS_MASK_SUPPORTED ? " masked" : "")}
                    type={showPw || CSS_MASK_SUPPORTED ? "text" : "password"}
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="输入临时密码…"
                    value={password}
                    onChange={(e) => onPasswordChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        setPopover(null);
                        onStart();
                      }
                    }}
                  />
                  {password.length > 0 ? (
                    <button
                      type="button"
                      className="icon-btn sm clear-pw"
                      onClick={() => onPasswordChange("")}
                      title="清除输入"
                      aria-label="清除输入"
                    >
                      <XIcon size={12} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="icon-btn sm"
                    onClick={() => setShowPw((v) => !v)}
                    title={showPw ? "隐藏密码" : "显示密码"}
                    aria-label={showPw ? "隐藏密码" : "显示密码"}
                  >
                    <EyeIcon off={showPw} size={13} />
                  </button>
                </div>

                <label className="pill-check">
                  <input
                    type="checkbox"
                    checked={rememberPassword}
                    onChange={(e) => onRememberPasswordChange(e.target.checked)}
                  />
                  <span>解压时记住到本机密码库</span>
                </label>
              </div>
            ) : null}

            <button
              type="button"
              className={`dock-pill${password.length > 0 ? " has-value" : ""}${
                popover === "pw" ? " active" : ""
              }`}
              onClick={() => setPopover((cur) => (cur === "pw" ? null : "pw"))}
            >
              <LockIcon size={13} />
              <span>{password.length > 0 ? "已设临时密码" : "临时密码"}</span>
            </button>
          </div>

          {/* 输出位置 Popover */}
          <div className="popover-anchor">
            {popover === "output" ? renderOutputPopover() : null}
            <button
              type="button"
              className={`dock-pill${settings.outputRoot ? " has-value" : ""}${
                popover === "output" ? " active" : ""
              }`}
              onClick={() => setPopover((cur) => (cur === "output" ? null : "output"))}
              title={settings.outputRoot ?? "原压缩包所在目录"}
            >
              <FolderIcon size={13} />
              <span className="dock-pill-text">输出：{outputShortLabel}</span>
              <ChevronDownIcon size={12} />
            </button>
          </div>

          {queuedTasks.length > 0 ? (
            <span className="dock-summary">
              待解 {queuedTasks.length} 项 · {humanBytes(queuedSize)}
            </span>
          ) : null}
        </div>

        <div className="dock-right">
          {!running ? (
            <>
              {retryableTasks.length > 0 ? (
                <button type="button" className="btn-soft" onClick={onRetryFailed}>
                  <RefreshIcon size={13} />
                  <span>重试异常 ({retryableTasks.length})</span>
                </button>
              ) : null}
              <button
                type="button"
                className="btn-primary"
                disabled={queuedTasks.length === 0}
                onClick={onStart}
              >
                开始解压{queuedTasks.length > 0 ? ` (${queuedTasks.length})` : ""}
              </button>
            </>
          ) : (
            <>
              {paused ? (
                <button type="button" className="btn-soft" onClick={onResume}>
                  继续
                </button>
              ) : (
                <button type="button" className="btn-soft" onClick={onPause}>
                  暂停
                </button>
              )}
              <button type="button" className="btn-danger-soft" onClick={onCancel}>
                取消
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
}
