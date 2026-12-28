import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * 一组分段按钮，每段是一个链接：看板的时间范围、审核和举报的「待处理 / 已处理」。
 * 选中的值写在地址里，刷新和分享都保持
 */
export function SegmentedLinks({
  label,
  items,
  current,
}: {
  label: string;
  items: readonly { value: string; label: string; href: string }[];
  current: string;
}) {
  return (
    <nav className="inline-flex rounded-lg border bg-card p-0.5 shadow-xs" aria-label={label}>
      {items.map((item) => (
        <Link
          key={item.value}
          href={item.href}
          aria-current={item.value === current ? "page" : undefined}
          className={cn(
            "rounded-md px-3 py-1 text-sm text-muted-foreground transition-colors hover:text-foreground",
            item.value === current && "bg-primary text-primary-foreground hover:text-primary-foreground",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
