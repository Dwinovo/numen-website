import type { ReactNode } from "react";
import { Badge } from "@/components/admin/ui/badge";
import type { Tone } from "@/components/ui/blocks";
import { cn } from "@/lib/utils";

/** 状态标签的颜色：和前台的 Tone 同一套含义（好的、在等的、坏的、无所谓的） */
const TONES: Record<Tone, string> = {
  accent: "border-success/30 bg-success/10 text-success",
  warning: "border-warning/30 bg-warning/10 text-warning",
  danger: "border-destructive/30 bg-destructive/10 text-destructive",
  info: "border-chart-2/30 bg-chart-2/10 text-chart-2",
  muted: "text-muted-foreground",
};

export function StatusBadge({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <Badge variant="outline" className={cn("gap-1.5", TONES[tone])}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {children}
    </Badge>
  );
}
