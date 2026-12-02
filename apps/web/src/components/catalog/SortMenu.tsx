"use client";
import { Check, ChevronDown } from "lucide-react";
import { MenuItem, MenuPanel, useMenu } from "@/components/site/Menu";
import styles from "./catalog.module.css";

export interface SortOption {
  key: string;
  label: string;
  /** 换成这种排序后的地址（保留搜索词，回到第一页），由页面算好 */
  href: string;
}

type Props = { options: readonly SortOption[]; current: string };

/**
 * 排序下拉（照 Modrinth 的「Sort by」）：按钮上是「排序：当前方式」，点开是全部方式，当前的用主题色标出来、右边一个勾。
 * 开合、悬停的过渡和页头的下拉是同一套（components/site/Menu）。
 */
export function SortMenu({ options, current }: Props) {
  const menu = useMenu();
  const selected = options.find((o) => o.key === current) ?? options[0];
  return (
    <div className={`menu ${styles.sortMenu}`} ref={menu.root}>
      <button {...menu.triggerProps} className={styles.sortButton}>
        <span className={styles.sortPrefix}>排序：</span>
        <b>{selected?.label}</b>
        <ChevronDown className={`menu-chevron ${styles.sortChevron}`} size={16} aria-hidden="true" />
      </button>
      <MenuPanel {...menu.panelProps} label="排序">
        {options.map((o) => (
          <MenuItem
            key={o.key}
            href={o.href}
            current={o.key === current ? "true" : undefined}
            keepScroll
            onSelect={menu.hide}
          >
            {o.label}
            {o.key === current && <Check className="menu-check" size={16} aria-hidden="true" />}
          </MenuItem>
        ))}
      </MenuPanel>
    </div>
  );
}
