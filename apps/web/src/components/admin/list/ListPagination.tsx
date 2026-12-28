import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { formatNumber } from "@/components/admin/labels";
import { Button } from "@/components/admin/ui/button";
import { cn } from "@/lib/utils";

/** 页码：首尾两页、当前页前后各一页，中间省略 */
function pagesAround(page: number, pages: number): (number | null)[] {
  const keep = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const sorted = [...keep].sort((a, b) => a - b);
  return sorted.flatMap((p, i) => (i > 0 && p - sorted[i - 1]! > 1 ? [null, p] : [p]));
}

/** 列表底部：一共多少条，翻页 */
export function ListPagination({
  page,
  pageSize,
  total,
  href,
}: {
  page: number;
  pageSize: number;
  total: number;
  href: (page: number) => string;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>
        共 {formatNumber(total)} 条{total > 0 && `，第 ${from}–${to} 条`}
      </span>
      {pages > 1 && (
        <nav className="flex items-center gap-1" aria-label="翻页">
          <Button variant="outline" size="icon" className="size-8" asChild={page > 1} disabled={page <= 1}>
            {page > 1 ? (
              <Link href={href(page - 1)} aria-label="上一页">
                <ChevronLeft />
              </Link>
            ) : (
              <ChevronLeft />
            )}
          </Button>
          {pagesAround(page, pages).map((p, i) =>
            p === null ? (
              // biome-ignore lint/suspicious/noArrayIndexKey: 省略号没有别的可以当键的东西
              <span key={`gap-${i}`} className="px-1">
                …
              </span>
            ) : (
              <Button
                key={p}
                variant={p === page ? "default" : "ghost"}
                size="icon"
                className={cn("size-8 tabular-nums", p !== page && "text-muted-foreground")}
                asChild
              >
                <Link href={href(p)} aria-current={p === page ? "page" : undefined}>
                  {p}
                </Link>
              </Button>
            ),
          )}
          <Button variant="outline" size="icon" className="size-8" asChild={page < pages} disabled={page >= pages}>
            {page < pages ? (
              <Link href={href(page + 1)} aria-label="下一页">
                <ChevronRight />
              </Link>
            ) : (
              <ChevronRight />
            )}
          </Button>
        </nav>
      )}
    </div>
  );
}
