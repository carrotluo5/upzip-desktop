import { useEffect, useMemo, useRef, useState } from "react";
import { Drawer } from "./Drawer";
import { CopyIcon, FolderIcon, TrashIcon } from "./Icons";

interface LogsDrawerProps {
  open: boolean;
  logs: string[];
  canOpenDir: boolean;
  onClose: () => void;
  onCopy: () => void;
  onClear: () => void;
  onOpenDir: () => void;
}

function lineTone(line: string): "bad" | "warn" | "ok" | "normal" {
  if (line.includes("失败") || line.includes("错误") || line.includes("未找到")) return "bad";
  if (line.includes("需密码") || line.includes("警告") || line.includes("跳过")) return "warn";
  if (line.includes("批次完成") || line.includes("已保存") || line.includes("成功")) return "ok";
  return "normal";
}

function splitStamp(line: string): { stamp: string | null; body: string } {
  if (line.startsWith("[")) {
    const end = line.indexOf("] ");
    if (end > 0 && end <= 12) {
      return { stamp: line.slice(0, end + 1), body: line.slice(end + 2) };
    }
  }
  return { stamp: null, body: line };
}

export function LogsDrawer({
  open,
  logs,
  canOpenDir,
  onClose,
  onCopy,
  onClear,
  onOpenDir,
}: LogsDrawerProps) {
  const [filter, setFilter] = useState("");
  const boxRef = useRef<HTMLDivElement | null>(null);

  const visibleLogs = useMemo(() => {
    const q = filter.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((line) => line.toLowerCase().includes(q));
  }, [logs, filter]);

  useEffect(() => {
    if (open && boxRef.current && !filter.trim()) {
      boxRef.current.scrollTop = boxRef.current.scrollHeight;
    }
  }, [open, logs, filter]);

  return (
    <Drawer
      open={open}
      title="运行日志"
      subtitle={`共 ${logs.length} 条记录 · 同步写入本地日志`}
      width={540}
      onClose={onClose}
      headerExtra={
        <div className="btn-group">
          <button
            type="button"
            className="icon-btn"
            onClick={onCopy}
            disabled={logs.length === 0}
            title="复制日志"
            aria-label="复制日志"
          >
            <CopyIcon size={15} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onOpenDir}
            disabled={!canOpenDir}
            title="打开日志目录"
            aria-label="打开日志目录"
          >
            <FolderIcon size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            onClick={onClear}
            disabled={logs.length === 0}
            title="清空当前日志视图"
            aria-label="清空当前日志视图"
          >
            <TrashIcon size={15} />
          </button>
        </div>
      }
    >
      <div className="drawer-stack fill">
        <input
          type="search"
          className="input-clean"
          placeholder="搜索过滤日志…"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />

        <div className="log-viewer" ref={boxRef}>
          {visibleLogs.length === 0 ? (
            <div className="drawer-empty">{logs.length === 0 ? "暂无日志" : "没有匹配的日志行"}</div>
          ) : (
            visibleLogs.map((line, index) => {
              const { stamp, body } = splitStamp(line);
              const tone = lineTone(body);
              return (
                <div className={`logline tone-${tone}`} key={index}>
                  {stamp ? <span className="log-stamp">{stamp} </span> : null}
                  <span>{body}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Drawer>
  );
}
