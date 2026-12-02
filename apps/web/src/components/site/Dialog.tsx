"use client";
import { X } from "lucide-react";
import { createContext, type ReactNode, useContext, useEffect, useId, useRef } from "react";

interface Props {
  /** 弹窗的名字。titleHidden 时只给读屏，界面上由内容自己带标题（比如登录框顶上的 logo） */
  title: string;
  titleHidden?: boolean;
  /** 加在 <dialog> 上，比如换宽度 */
  className?: string;
  /** 换掉内容区默认的内边距和间距 */
  bodyClassName?: string;
  /** 点右上角的叉、按 Esc、点遮罩都会调它；由调用方决定怎么关（收起状态、路由后退……） */
  onClose: () => void;
  /**
   * 关闭按钮由内容自己用 <DialogClose /> 放（比如会翻转的卡片，叉要跟着卡片一起转）；
   * 不给就由弹窗放在右上角
   */
  closeInContent?: boolean;
  children: ReactNode;
}

/** 弹窗里的内容拿到「关掉这个弹窗」；不在弹窗里时是 null */
const DialogCloseContext = createContext<(() => void) | null>(null);

/** 弹窗的关闭按钮（右上角的叉），放在内容里任何位置；同一组件不在弹窗里用时不显示 */
export function DialogClose({ className }: { className?: string }) {
  const close = useContext(DialogCloseContext);
  if (!close) return null;
  return (
    <button
      type="button"
      className={className ? `dialog-close ${className}` : "dialog-close"}
      aria-label="关闭"
      onClick={close}
    >
      <X size={18} aria-hidden="true" />
    </button>
  );
}

/**
 * 全站共用的弹窗，基于原生 <dialog> 的 showModal：浏览器负责把焦点关在弹窗里、背后的页面不可操作、Esc 关闭，
 * 渲染在顶层，不用 portal 也不会被父元素的 overflow 或层级挡住。挂载时打开，卸载时关闭，所以开关由调用方是否渲染它决定。
 */
export function Dialog({ title, titleHidden, className, bodyClassName, onClose, closeInContent, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: 点遮罩关闭只是鼠标的便利，键盘用 Esc 或关闭按钮
    <dialog
      ref={ref}
      className={className ? `dialog ${className}` : "dialog"}
      aria-labelledby={titleId}
      onCancel={(e) => {
        // Esc：不让浏览器自己关，交给调用方，状态才和界面一致
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // 内容包在 .dialog-body 里，点到 <dialog> 本身只可能是点在遮罩上
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <DialogCloseContext.Provider value={onClose}>
        <div className={bodyClassName ?? "dialog-body"}>
          <h2 id={titleId} className={titleHidden ? "vh" : "dialog-title"}>
            {title}
          </h2>
          {children}
        </div>
        {!closeInContent && <DialogClose />}
      </DialogCloseContext.Provider>
    </dialog>
  );
}
