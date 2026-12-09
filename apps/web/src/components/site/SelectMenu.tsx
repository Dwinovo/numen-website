"use client";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";
import { MenuItem, MenuPanel, useMenu } from "./Menu";

export interface SelectOption {
  key: string;
  label: string;
  /** 名字前面的小图标（图片地址，如加载器的 logo），不给就只有名字 */
  icon?: string;
  /** 选它就跳到这个地址（只换查询参数，如列表的排序）。不给就是页内的选择，由 onChange 接 */
  href?: string;
}

/**
 * 从几项里选一项的下拉（照 Modrinth 的「Sort by」）：按钮上是「前缀：当前项」（前缀可以不要，如下载页嵌在一句话里），
 * 点开是全部选项，当前的用主题色标出来、右边一个勾；选项可以带小图标，按钮和列表里都显示在名字前面（同 Node.js 下载页）。面板、菜单项和开合过渡是全站共用的那套（./Menu）。
 * 选项多时列表固定高度、里面滚动（同 NeoForge 官网选 MC 版本），打开时滚到当前项在正中。
 * 选项带 href 时是链接，不开 JS 也能用；不带时是按钮，选了调 onChange。按钮的高度、圆角和字号跟着所在行的 --control-*。
 */
export function SelectMenu({
  label,
  prefix = false,
  options,
  current,
  onChange,
  className,
}: {
  /** 菜单名，读屏软件读的 */
  label: string;
  /** 按钮上当前项前面要不要显示菜单名 */
  prefix?: boolean;
  options: readonly SelectOption[];
  current: string;
  onChange?: (key: string) => void;
  className?: string | undefined;
}) {
  const menu = useMenu();
  const list = useRef<HTMLDivElement>(null);
  const selected = options.find((o) => o.key === current) ?? options[0];
  // 打开时把列表滚到当前项在正中（只滚列表自己，不动整页）
  useEffect(() => {
    const box = list.current;
    const item = box?.querySelector<HTMLElement>("[aria-current]");
    if (!menu.open || !box || !item) return;
    box.scrollTop = item.offsetTop - box.offsetTop - (box.clientHeight - item.offsetHeight) / 2;
  }, [menu.open]);

  return (
    <div className={className ? `menu select-menu ${className}` : "menu select-menu"} ref={menu.root}>
      <button {...menu.triggerProps} className="select-button" aria-label={`${label}：${selected?.label ?? ""}`}>
        {prefix && <span className="select-prefix">{label}：</span>}
        {selected?.icon && <OptionIcon src={selected.icon} />}
        <b>{selected?.label}</b>
        <ChevronDown className="menu-chevron select-chevron" size={16} aria-hidden="true" />
      </button>
      <MenuPanel {...menu.panelProps} label={label}>
        <div className="select-options" ref={list}>
          {options.map((o) => (
            <MenuItem
              key={o.key}
              {...(o.href === undefined ? {} : { href: o.href, keepScroll: true })}
              current={o.key === current ? "true" : undefined}
              onSelect={() => {
                onChange?.(o.key);
                menu.hide();
              }}
            >
              {o.icon && <OptionIcon src={o.icon} />}
              {o.label}
              {o.key === current && <Check className="menu-check" size={16} aria-hidden="true" />}
            </MenuItem>
          ))}
        </div>
      </MenuPanel>
    </div>
  );
}

/** 选项名字前面的小图标，装饰用（名字已经说清楚了） */
function OptionIcon({ src }: { src: string }) {
  // biome-ignore lint/performance/noImgElement: 16px 的官方小图标，原图直接用，用不着 next/image
  return <img className="select-icon" src={src} alt="" width={16} height={16} />;
}
