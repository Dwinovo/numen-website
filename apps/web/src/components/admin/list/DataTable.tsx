import { ArrowDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin/ui/table";
import { cn } from "@/lib/utils";

export interface Column<Row> {
  id: string;
  header: string;
  cell: (row: Row) => ReactNode;
  /** 能按这一列排序时，给排序参数的值（都是从大到小、从新到旧） */
  sort?: string;
  align?: "left" | "right";
  /** 表头和单元格都加（宽度这类） */
  className?: string;
  /** 只加在单元格上（比如时间用浅色字） */
  cellClassName?: string;
}

/**
 * 后台的数据表：列由页面给出（表头、单元格怎么画、能不能排序），数据在服务端分好页、排好序。
 * 能排序的表头是链接，点了换排序（地址参数），当前的排序列标一个箭头
 */
export function DataTable<Row>({
  columns,
  rows,
  rowKey,
  sort,
  empty,
}: {
  columns: readonly Column<Row>[];
  rows: readonly Row[];
  rowKey: (row: Row) => string;
  sort?: { current: string; href: (sort: string) => string };
  empty: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader className="bg-muted/50">
          <TableRow>
            {columns.map((c) => (
              <TableHead key={c.id} className={cn(c.align === "right" && "text-right", c.className)}>
                {c.sort && sort ? (
                  <Link
                    href={sort.href(c.sort)}
                    className={cn(
                      "inline-flex items-center gap-1 hover:text-foreground",
                      sort.current === c.sort ? "text-foreground" : "text-muted-foreground",
                    )}
                    aria-current={sort.current === c.sort ? "true" : undefined}
                  >
                    {c.header}
                    <ArrowDown className={cn("size-3.5", sort.current !== c.sort && "opacity-30")} />
                  </Link>
                ) : (
                  c.header
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.length === 0 ? (
            <TableRow>
              <TableCell colSpan={columns.length} className="h-32 text-center text-muted-foreground">
                {empty}
              </TableCell>
            </TableRow>
          ) : (
            rows.map((row) => (
              <TableRow key={rowKey(row)}>
                {columns.map((c) => (
                  <TableCell
                    key={c.id}
                    className={cn(c.align === "right" && "text-right tabular-nums", c.className, c.cellClassName)}
                  >
                    {c.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
