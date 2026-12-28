"use client";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Area, AreaChart } from "recharts";
import { MetricInfo } from "@/components/admin/dashboard/MetricInfo";
import { changeOf, formatChange, formatDay, formatNumber } from "@/components/admin/labels";
import { Badge } from "@/components/admin/ui/badge";
import { Card, CardAction, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/admin/ui/chart";
import { cn } from "@/lib/utils";
import type { MetricSeries } from "@/server/dashboard";

/** 核心指标卡：这段时间的合计、和上一段比的变化、每天的走势（小图） */
export function KpiCard({ series, days }: { series: MetricSeries; days: readonly string[] }) {
  const change = changeOf(series.total, series.previous);
  const data = series.values.map((value, i) => ({ day: days[i], value }));
  const gradient = `kpi-${series.key.replace(/\W/g, "-")}`;
  const config = { value: { label: series.label, color: "var(--chart-1)" } } satisfies ChartConfig;
  return (
    <Card className="gap-3 overflow-hidden pb-0">
      <CardHeader>
        <CardDescription className="flex items-center gap-1.5">
          {series.label}
          <MetricInfo text={series.description} />
        </CardDescription>
        <CardTitle className="text-2xl font-semibold tabular-nums">{formatNumber(series.total)}</CardTitle>
        <CardAction>
          {change === null ? (
            <Badge variant="outline">上期为 0</Badge>
          ) : (
            <Badge
              variant="outline"
              className={cn(change > 0 && "text-success", change < 0 && "text-destructive")}
              title={`上一段时间：${formatNumber(series.previous)}`}
            >
              {change >= 0 ? <TrendingUp /> : <TrendingDown />}
              {formatChange(change)}
            </Badge>
          )}
        </CardAction>
      </CardHeader>
      <CardFooter className="flex-col items-stretch gap-1 px-0">
        <p className="px-6 text-xs text-muted-foreground">
          日均 {formatNumber(Math.round(series.total / Math.max(1, days.length)))} · 上一段{" "}
          {formatNumber(series.previous)}
        </p>
        <ChartContainer config={config} className="aspect-auto h-14 w-full">
          <AreaChart data={data} margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--color-value)" stopOpacity={0.28} />
                <stop offset="100%" stopColor="var(--color-value)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <ChartTooltip
              cursor={{ stroke: "var(--border)" }}
              content={<ChartTooltipContent labelFormatter={(_, payload) => formatDay(payload[0]?.payload.day)} />}
            />
            <Area
              dataKey="value"
              type="monotone"
              stroke="var(--color-value)"
              strokeWidth={2}
              fill={`url(#${gradient})`}
              isAnimationActive={false}
            />
          </AreaChart>
        </ChartContainer>
      </CardFooter>
    </Card>
  );
}
