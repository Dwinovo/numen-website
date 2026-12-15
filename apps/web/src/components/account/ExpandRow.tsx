"use client";
import { AnimatePresence, motion } from "motion/react";
import { type ComponentProps, type ReactNode, useEffect, useId, useState } from "react";
import { Row } from "@/components/ui/blocks";
import styles from "./account.module.css";

/** 展开、收起：高度和透明度一起过渡，不回弹 */
const EXPAND = { duration: 0.25, ease: [0.4, 0, 0.2, 1] } as const;
/** 做完后按钮旁边的提示留多久 */
const NOTICE_MS = 2500;

/**
 * 点右边的按钮才展开表单的一行（照 GitHub、Google 账号的安全设置），平时只显示现状。
 * children 拿到 done：表单提交成功后调它，这一行收起来，按钮旁边短暂显示一句结果（如「密码已修改」）。
 */
export function ExpandRow({
  label,
  children,
  ...row
}: Omit<ComponentProps<typeof Row>, "action" | "children"> & {
  /** 收起时按钮上的字，如「修改」「换绑」 */
  label: string;
  children: (done: (notice: string) => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const id = useId();
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);
  const done = (text: string) => {
    setOpen(false);
    setNotice(text);
  };
  return (
    <Row
      {...row}
      action={
        <div className={styles.rowAction}>
          {notice && (
            <span className={styles.notice} role="status">
              {notice}
            </span>
          )}
          <button
            type="button"
            className="btn btn-sm"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => setOpen(!open)}
          >
            {open ? "取消" : label}
          </button>
        </div>
      }
    >
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id={id}
            className={styles.expand}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={EXPAND}
          >
            <div className={styles.expandBody}>{children(done)}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </Row>
  );
}
