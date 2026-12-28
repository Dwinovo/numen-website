"use client";
import { Info } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/admin/ui/tooltip";

/** 指标名旁边的小图标：悬停看这个指标怎么算（取自指标声明里的 description） */
export function MetricInfo({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger className="inline-flex text-muted-foreground/70 hover:text-foreground" aria-label="说明">
        <Info className="size-3.5" />
      </TooltipTrigger>
      <TooltipContent className="max-w-64 leading-relaxed">{text}</TooltipContent>
    </Tooltip>
  );
}
