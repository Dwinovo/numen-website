import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { formatNumber } from "@/components/admin/labels";
import { Card, CardAction, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { cn } from "@/lib/utils";

/** 一个当前的数：待审核、待处理的举报、用户总数……有待办时可以标成 attention，并给出去处理的链接 */
export function StatCard({
  label,
  value,
  icon: Icon,
  detail,
  href,
  action,
  attention = false,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  detail: ReactNode;
  href?: string;
  action?: string;
  attention?: boolean;
}) {
  return (
    <Card className={cn("gap-2", attention && "border-warning/60 bg-warning/5")}>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{formatNumber(value)}</CardTitle>
        <CardAction>
          <span
            className={cn(
              "grid size-9 place-items-center rounded-lg bg-muted text-muted-foreground",
              attention && "bg-warning/15 text-warning",
            )}
          >
            <Icon className="size-4.5" />
          </span>
        </CardAction>
      </CardHeader>
      <CardFooter className="justify-between gap-2 text-xs text-muted-foreground">
        <span>{detail}</span>
        {href && action && (
          <Link className="shrink-0 font-medium text-primary hover:underline" href={href}>
            {action} →
          </Link>
        )}
      </CardFooter>
    </Card>
  );
}
