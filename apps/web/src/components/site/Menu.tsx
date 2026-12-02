"use client";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { type CSSProperties, createContext, type ReactNode, useContext, useId, useRef, useState } from "react";
import { useDismiss } from "./useDismiss";

/**
 * 站上的下拉菜单（页头的「发现资源」和账号菜单、列表页的排序）共用的一套：开关、弹出的面板、菜单项。
 * 面板贴着按钮的右边、至少和按钮一样宽，顶上一个小三角指着按钮的正中；开合照 21st.dev 的 Shifting Dropdown，
 * 往上浮 8px 淡入、沉下去淡出；鼠标或键盘移到哪一项，悬停的底色就滑到哪一项。样式是 site.css 里的 .menu-*。
 */

/** 面板开合 */
const POP = { duration: 0.25, ease: [0.4, 0, 0.2, 1] } as const;
/** 悬停底色在菜单项之间滑动 */
const SLIDE = { type: "spring", visualDuration: 0.25, bounce: 0.15 } as const;

/**
 * 一个下拉的开关。root 给包住按钮和面板的元素，triggerProps 给按钮，panelProps 给 <MenuPanel>。
 * 点外面、按 Esc、换页面都收起。打开时量一下按钮的宽度，小三角按它对准按钮正中。
 */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const [anchorWidth, setAnchorWidth] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  const show = () => {
    setAnchorWidth(trigger.current?.offsetWidth ?? 0);
    setOpen(true);
  };
  const hide = () => setOpen(false);
  useDismiss(root, { isOpen: () => open, close: hide, trigger: () => trigger.current });
  return {
    open,
    show,
    hide,
    root,
    triggerProps: {
      ref: trigger,
      type: "button" as const,
      "aria-expanded": open,
      "aria-controls": id,
      "data-open": open || undefined,
      onClick: () => (open ? hide() : show()),
    },
    panelProps: { open, id, anchorWidth },
  };
}

interface Hover {
  hovered: string | null;
  setHovered: (key: string | null) => void;
  layoutId: string;
}
const HoverContext = createContext<Hover | null>(null);

/** 弹出的面板：开着时出现，关上时带着过渡消失 */
export function MenuPanel({
  open,
  id,
  anchorWidth,
  label,
  className,
  children,
}: {
  open: boolean;
  id: string;
  anchorWidth: number;
  /** 读屏软件读到的菜单名 */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const layoutId = useId();
  return (
    <AnimatePresence>
      {open && (
        <motion.nav
          id={id}
          aria-label={label}
          className={className ? `menu-panel ${className}` : "menu-panel"}
          style={{ "--menu-anchor": `${anchorWidth}px` } as CSSProperties}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={POP}
          onMouseLeave={() => setHovered(null)}
        >
          <span className="menu-nub" aria-hidden="true" />
          <HoverContext.Provider value={{ hovered, setHovered, layoutId }}>{children}</HoverContext.Provider>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}

/**
 * 菜单里的一项：给了 href 是链接，没给是按钮（如「退出」）。
 * current：当前所在的页面（page）或当前选中的选项（true），用主题色标出来。
 */
export function MenuItem({
  href,
  external,
  current,
  keepScroll,
  onSelect,
  children,
}: {
  href?: string;
  external?: boolean | undefined;
  current?: "page" | "true" | undefined;
  /** 跳过去后不回到页顶（只换查询参数的选项，如排序） */
  keepScroll?: boolean;
  onSelect?: () => void;
  children: ReactNode;
}) {
  const hover = useContext(HoverContext);
  const key = useId();
  const props = {
    className: "menu-item",
    onMouseEnter: () => hover?.setHovered(key),
    onFocus: () => hover?.setHovered(key),
    onClick: onSelect,
  };
  const body = (
    <>
      {hover?.hovered === key && <motion.span layoutId={hover.layoutId} className="menu-hover" transition={SLIDE} />}
      {children}
    </>
  );
  if (href === undefined) {
    return (
      <button type="button" {...props}>
        {body}
      </button>
    );
  }
  return external ? (
    <a href={href} target="_blank" rel="noopener" aria-current={current} {...props}>
      {body}
    </a>
  ) : (
    <Link href={href} scroll={!keepScroll} aria-current={current} {...props}>
      {body}
    </Link>
  );
}
