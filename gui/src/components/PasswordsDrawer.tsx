import { useState } from "react";
import { isPasswordEmpty } from "../task-logic";
import { CSS_MASK_SUPPORTED, maskPassword } from "../utils";
import { Drawer } from "./Drawer";
import { EyeIcon, RefreshIcon, TrashIcon } from "./Icons";

interface PasswordsDrawerProps {
  open: boolean;
  passwords: string[];
  configPath: string;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onAdd: (value: string) => Promise<boolean>;
  onRemove: (index: number) => Promise<void>;
  onClear: () => Promise<void>;
}

export function PasswordsDrawer({
  open,
  passwords,
  configPath,
  onClose,
  onRefresh,
  onAdd,
  onRemove,
  onClear,
}: PasswordsDrawerProps) {
  const [input, setInput] = useState("");
  const [revealed, setRevealed] = useState<number[]>([]);

  async function handleAdd() {
    const ok = await onAdd(input);
    if (ok) setInput("");
  }

  function toggleReveal(index: number) {
    setRevealed((prev) =>
      prev.includes(index) ? prev.filter((v) => v !== index) : prev.concat(index),
    );
  }

  return (
    <Drawer
      open={open}
      title="密码库"
      subtitle="按顺序自动尝试每一层压缩包与容器"
      width={440}
      onClose={onClose}
      headerExtra={
        <div className="btn-group">
          <button
            type="button"
            className="icon-btn"
            onClick={() => void onRefresh()}
            title="刷新密码库"
            aria-label="刷新密码库"
          >
            <RefreshIcon size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            disabled={passwords.length === 0}
            onClick={() => void onClear()}
            title="清空全部密码"
            aria-label="清空全部密码"
          >
            <TrashIcon size={15} />
          </button>
        </div>
      }
      footer={
        <div className="drawer-foot-meta">
          <span className="mono-ellipsis" title={configPath}>
            位置：{configPath || "—"}
          </span>
          <span>仅本地明文保存 · 不联网</span>
        </div>
      }
    >
      <div className="drawer-stack">
        <div className="pw-add-row">
          <input
            className={"input-clean" + (CSS_MASK_SUPPORTED ? " masked" : "")}
            type={CSS_MASK_SUPPORTED ? "text" : "password"}
            autoComplete="off"
            spellCheck={false}
            autoCorrect="off"
            autoCapitalize="off"
            placeholder="添加常用密码（支持中文直接键入）"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleAdd();
            }}
          />
          <button
            type="button"
            className="btn-primary"
            onClick={() => void handleAdd()}
            disabled={isPasswordEmpty(input)}
          >
            添加
          </button>
        </div>

        <div className="pw-list">
          {passwords.length === 0 ? (
            <div className="drawer-empty">密码库为空 — 添加后将在解压时自动按顺序尝试</div>
          ) : (
            passwords.map((value, index) => {
              const isShown = revealed.includes(index);
              return (
                <div className="pw-item" key={index}>
                  <span className="pw-idx">#{index + 1}</span>
                  <span className="pw-val">{isShown ? value : maskPassword(value)}</span>
                  <div className="btn-group">
                    <button
                      type="button"
                      className="icon-btn sm"
                      onClick={() => toggleReveal(index)}
                      title={isShown ? "隐藏明文" : "显示明文"}
                      aria-label={isShown ? "隐藏明文" : "显示明文"}
                    >
                      <EyeIcon off={isShown} size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn sm danger"
                      onClick={() => {
                        setRevealed((prev) =>
                          prev.filter((v) => v !== index).map((v) => (v > index ? v - 1 : v)),
                        );
                        void onRemove(index);
                      }}
                      title="删除密码"
                      aria-label="删除密码"
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </Drawer>
  );
}
