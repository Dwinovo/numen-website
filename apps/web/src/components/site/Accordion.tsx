"use client";
import { ChevronDown } from "lucide-react";
import { type ReactNode, useId } from "react";

export interface AccordionItem {
  key: string;
  /** 标题行里的内容（右边的箭头由这里加） */
  head: ReactNode;
  content: ReactNode;
}

/**
 * 一组能各自展开、收起的条目（照 21st.dev 的 Changelog Accordion）：标题行右边一个箭头，点了展开下面的内容，
 * 高度 0.2 秒过渡，箭头转半圈；可以同时开好几条。开着哪几条由外面管（open / onToggle），方便和页面上别的选择联动。
 * 收起的内容设成 inert，键盘和读屏软件都跳过它。样式是 site.css 里的 .accordion-*。
 */
export function Accordion({
  items,
  open,
  onToggle,
  className,
}: {
  items: readonly AccordionItem[];
  open: (key: string) => boolean;
  onToggle: (key: string) => void;
  className?: string | undefined;
}) {
  const id = useId();
  return (
    <div className={className ? `accordion ${className}` : "accordion"}>
      {items.map((item) => {
        const isOpen = open(item.key);
        const head = `${id}-${item.key}-head`;
        const panel = `${id}-${item.key}-panel`;
        return (
          <div key={item.key} className="accordion-item" data-open={isOpen || undefined}>
            <h3 className="accordion-head">
              <button
                type="button"
                id={head}
                aria-expanded={isOpen}
                aria-controls={panel}
                onClick={() => onToggle(item.key)}
              >
                <span className="accordion-title">{item.head}</span>
                <ChevronDown className="accordion-chevron" size={16} aria-hidden="true" />
              </button>
            </h3>
            <section id={panel} aria-labelledby={head} className="accordion-panel" inert={!isOpen}>
              <div className="accordion-body">{item.content}</div>
            </section>
          </div>
        );
      })}
    </div>
  );
}
