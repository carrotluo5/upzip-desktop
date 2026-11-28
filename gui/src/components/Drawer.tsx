import { ReactNode, useEffect, useState } from "react";
import { XIcon } from "./Icons";

interface DrawerProps {
  open: boolean;
  title: string;
  subtitle?: string;
  headerExtra?: ReactNode;
  footer?: ReactNode;
  width?: number;
  closeOnEscape?: boolean;
  onClose: () => void;
  children: ReactNode;
}

const EXIT_DURATION_MS = 240;

/**
 * Right-side slide-over drawer with smooth enter and exit transitions.
 * Mounts immediately on `open: true` and keeps DOM mounted until the exit
 * animation completes on `open: false`.
 */
export function Drawer({
  open,
  title,
  subtitle,
  headerExtra,
  footer,
  width = 460,
  closeOnEscape = true,
  onClose,
  children,
}: DrawerProps) {
  const [mounted, setMounted] = useState(open);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      setMounted(true);
      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setVisible(true);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.cancelAnimationFrame(raf2);
      };
    }

    setVisible(false);
    if (!mounted) return;
    const timer = window.setTimeout(() => {
      setMounted(false);
    }, EXIT_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [open, mounted]);

  useEffect(() => {
    if (!open || !closeOnEscape) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, closeOnEscape, onClose]);

  if (!mounted) return null;

  return (
    <div
      className={`drawer-scrim${visible ? " is-open" : ""}`}
      role="presentation"
      onClick={onClose}
    >
      <aside
        className={`drawer-panel${visible ? " is-open" : ""}`}
        style={{ width: `min(${width}px, 100vw)` }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
      >
        <header className="drawer-head">
          <div className="drawer-title-group">
            <h2 className="drawer-title">{title}</h2>
            {subtitle ? <p className="drawer-sub">{subtitle}</p> : null}
          </div>
          <div className="drawer-head-right">
            {headerExtra}
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              title="关闭 (Esc)"
              aria-label="关闭"
            >
              <XIcon size={16} />
            </button>
          </div>
        </header>

        <div className="drawer-body">{children}</div>

        {footer ? <footer className="drawer-foot">{footer}</footer> : null}
      </aside>
    </div>
  );
}
