import { memo, useEffect, useRef, useState } from "react";
import { Task } from "../types";
import { isPasswordEmpty } from "../task-logic";
import { CSS_MASK_SUPPORTED, humanBytes, kindLabel, passwordStateLabel, stageLabel, statusLabel } from "../utils";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  ArchiveIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  EyeIcon,
  FolderIcon,
  LoaderIcon,
  LockIcon,
  RefreshIcon,
  SearchIcon,
  SkipIcon,
  XIcon,
} from "./Icons";

export interface TaskRowProps {
  task: Task;
  running: boolean;
  onRetry: (path: string) => void;
  onRetryWithPassword: (path: string, password: string, remember: boolean) => void;
  onReextract: (path: string) => void;
  onReveal: (path: string) => void;
  onInspect: (path: string) => void;
  onRemove: (key: string) => void;
  onToggleWarnings: (key: string) => void;
}

function taskTone(task: Task): "queued" | "running" | "success" | "needs_password" | "failed" | "muted" {
  if (task.phase === "queued") return "queued";
  if (task.phase === "running") return "running";
  switch (task.status) {
    case "success":
      return "success";
    case "needs_password":
      return "needs_password";
    case "failed":
      return "failed";
    default:
      return "muted";
  }
}

function renderStatusIcon(tone: ReturnType<typeof taskTone>) {
  switch (tone) {
    case "running":
      return <LoaderIcon size={16} className="spin" />;
    case "success":
      return <CheckCircleIcon size={16} />;
    case "needs_password":
      return <LockIcon size={15} />;
    case "failed":
      return <AlertCircleIcon size={16} />;
    case "muted":
      return <SkipIcon size={15} />;
    default:
      return <ArchiveIcon size={16} />;
  }
}

export const TaskRow = memo(function TaskRow({
  task,
  running,
  onRetry,
  onRetryWithPassword,
  onReextract,
  onReveal,
  onInspect,
  onRemove,
  onToggleWarnings,
}: TaskRowProps) {
  const [pwOpen, setPwOpen] = useState(false);
  const [inlinePw, setInlinePw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [rememberPw, setRememberPw] = useState(false);
  const pwInputRef = useRef<HTMLInputElement | null>(null);

  const detection = task.detection ?? null;
  const size = task.size ?? detection?.size ?? null;
  const warnings = task.warnings ?? [];
  const warningsOpen = task.warningsOpen === true && warnings.length > 0;
  const tone = taskTone(task);

  const isNeedsPassword = task.phase === "done" && task.status === "needs_password";
  const isRetryable = task.phase === "done" && (task.status === "failed" || task.status === "cancelled");
  const isReextract = task.phase === "done" && (task.status === "success" || task.status === "skipped");
  const showInlinePw = pwOpen && isNeedsPassword && !running;

  useEffect(() => {
    if (showInlinePw) {
      pwInputRef.current?.focus();
    }
  }, [showInlinePw]);

  const formatTag = detection
    ? detection.format && detection.kind === "archive"
      ? detection.format.toUpperCase()
      : `${kindLabel(detection.kind)}${detection.format ? ` · ${detection.format}` : ""}`
    : null;

  const metaParts: string[] = [];
  if (size != null) metaParts.push(humanBytes(size));

  if (task.phase === "queued") {
    metaParts.push(detection ? passwordStateLabel(detection.password_state) : "等待解压");
  } else if (task.phase === "running") {
    const stage = stageLabel(task.stage);
    metaParts.push(task.stageDetail ? `${stage} · ${task.stageDetail}` : stage);
    if (task.line) metaParts.push(task.line);
  } else {
    if (task.status === "success") {
      metaParts.push(`${task.files ?? 0} 项`);
      metaParts.push(`解出 ${humanBytes(task.bytes ?? 0)}`);
      metaParts.push(`${((task.elapsed_ms ?? 0) / 1000).toFixed(2)}s`);
      if (task.reason) metaParts.push(task.reason);
    } else if (task.status === "skipped") {
      metaParts.push(task.reason ?? "已跳过");
    } else {
      metaParts.push(statusLabel(task.status));
      if (task.reason) metaParts.push(task.reason);
    }
  }

  function submitInlinePassword() {
    if (running || isPasswordEmpty(inlinePw)) return;
    onRetryWithPassword(task.path, inlinePw, rememberPw);
    setPwOpen(false);
    setInlinePw("");
    setRememberPw(false);
    setShowPw(false);
  }

  const rowStyle =
    task.phase === "running" && task.percent != null
      ? ({ "--row-progress": `${Math.max(0, Math.min(100, task.percent))}%` } as React.CSSProperties)
      : undefined;

  return (
    <div className={`task-item tone-${tone}${warningsOpen || showInlinePw ? " expanded" : ""}`}>
      <div className="task-row" style={rowStyle}>
        <div className={`task-icon tone-${tone}`}>{renderStatusIcon(tone)}</div>

        <div className="task-main">
          <div className="task-line1">
            <span className="task-name" title={task.path}>
              {task.name}
            </span>
            {formatTag ? (
              <span className="task-tag" title={detection?.notes.join("；") || undefined}>
                {formatTag}
              </span>
            ) : null}
            {task.phase === "queued" && detection?.password_state === "needs_password" ? (
              <span className="task-tag warn">需密码</span>
            ) : null}
          </div>

          <div className="task-line2">
            <span className="task-meta" title={metaParts.join(" · ")}>
              {metaParts.join(" · ")}
            </span>
            {warnings.length > 0 ? (
              <button
                type="button"
                className={`warn-chip${warningsOpen ? " open" : ""}`}
                onClick={() => onToggleWarnings(task.key)}
              >
                <AlertTriangleIcon size={12} />
                <span>警告 {warnings.length}</span>
                <ChevronDownIcon size={12} className={warningsOpen ? "rot180" : ""} />
              </button>
            ) : null}
          </div>
        </div>

        <div className="task-right">
          {task.phase === "running" ? (
            <div className="task-prog" title={task.percent != null ? `${task.percent}%` : "处理中"}>
              <div className="task-prog-track">
                <div
                  className={`task-prog-fill${task.percent == null ? " indeterminate" : ""}`}
                  style={task.percent != null ? { width: `${task.percent}%` } : undefined}
                />
              </div>
              <span className="task-prog-pct">{task.percent != null ? `${task.percent}%` : "—"}</span>
            </div>
          ) : null}

          <div className="task-actions">
            {isNeedsPassword ? (
              <button
                type="button"
                className="btn-pill warn"
                disabled={running}
                onClick={() => setPwOpen((v) => !v)}
              >
                <LockIcon size={12} />
                <span>{showInlinePw ? "收起" : "输密码"}</span>
              </button>
            ) : null}

            {isRetryable ? (
              <button
                type="button"
                className="btn-pill accent"
                disabled={running}
                onClick={() => onRetry(task.path)}
              >
                <RefreshIcon size={12} />
                <span>重试</span>
              </button>
            ) : null}

            {task.phase === "done" && task.dest ? (
              <button
                type="button"
                className="btn-pill"
                onClick={() => onReveal(task.dest ?? "")}
                title={task.dest}
              >
                <FolderIcon size={12} />
                <span>定位</span>
              </button>
            ) : null}

            <div className="task-hover-actions">
              {task.phase === "queued" ? (
                <button
                  type="button"
                  className="icon-btn sm"
                  onClick={() => onInspect(task.path)}
                  title="探测格式与加密状态"
                  aria-label="探测格式与加密状态"
                >
                  <SearchIcon size={14} />
                </button>
              ) : null}

              {isReextract ? (
                <button
                  type="button"
                  className="icon-btn sm"
                  disabled={running}
                  onClick={() => onReextract(task.path)}
                  title="重新解压（忽略跳过记录）"
                  aria-label="重新解压"
                >
                  <RefreshIcon size={14} />
                </button>
              ) : null}

              {task.phase !== "running" ? (
                <button
                  type="button"
                  className="icon-btn sm danger"
                  disabled={running}
                  onClick={() => onRemove(task.key)}
                  title="从列表移除"
                  aria-label="移除"
                >
                  <XIcon size={14} />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {showInlinePw ? (
        <div className="task-inline-pw">
          <div className="pw-field compact">
            <input
              ref={pwInputRef}
              className={"input-clean sm" + (!showPw && CSS_MASK_SUPPORTED ? " masked" : "")}
              type={showPw || CSS_MASK_SUPPORTED ? "text" : "password"}
              autoComplete="off"
              spellCheck={false}
              placeholder={`为 ${task.name} 输入密码…`}
              value={inlinePw}
              onChange={(e) => setInlinePw(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitInlinePassword();
                if (e.key === "Escape") setPwOpen(false);
              }}
            />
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

          <label className="pill-check small">
            <input
              type="checkbox"
              checked={rememberPw}
              onChange={(e) => setRememberPw(e.target.checked)}
            />
            <span>存入密码库</span>
          </label>

          <button
            type="button"
            className="btn-primary sm"
            disabled={isPasswordEmpty(inlinePw)}
            onClick={submitInlinePassword}
          >
            重试解压
          </button>
          <button type="button" className="btn-ghost sm" onClick={() => setPwOpen(false)}>
            取消
          </button>
        </div>
      ) : null}

      {warningsOpen ? (
        <div className="task-warnings">
          <div className="task-warnings-title">警告详情（{warnings.length}）</div>
          <ul>
            {warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
});
