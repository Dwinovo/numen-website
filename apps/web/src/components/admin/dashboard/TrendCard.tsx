"use client";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { MetricInfo } from "@/components/admin/dashboard/MetricInfo";
import { formatDay, formatNumber } from "@/components/admin/labels";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/admin/ui/chart";
import type { MetricSeries } from "@/server/dashboard";

/** 三组的颜色，按顺序取（admin.css 的 --chart-1..3） */
const COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)"] as const;

/** 几个指标每天的走势，同一个纵轴（都是「次数」「人数」）。图例上直接写出每组的合计 */
export function TrendCard({
  title,
  description,
  series,
  days,
}: {
  title: string;
  description: string;
  series: readonly MetricSeries[];
  days: readonly string[];
}) {
  const shown = series.slice(0, COLORS.length);
  const config = Object.fromEntries(
    shown.map((s, i) => [`s${i}`, { label: s.label, color: COLORS[i]! }]),
  ) satisfies ChartConfig;
  const data = days.map((day, d) => ({ day, ...Object.fromEntries(shown.map((s, i) => [`s${i}`, s.values[d] ?? 0])) }));

  return (
    <Card className="gap-4">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
        <dl className="flex flex-wrap gap-x-6 gap-y-2 pt-2">
          {shown.map((s, i) => (
            <div key={s.key} className="grid gap-0.5">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span
                  className="size-2.5 shrink-0 rounded-[3px]"
                  style={{ background: COLORS[i] }}
                  aria-hidden="true"
                />
                {s.label}
                <MetricInfo text={s.description} />
              </dt>
              <dd className="text-lg font-semibold tabular-nums">{formatNumber(s.total)}</dd>
            </div>
          ))}
        </dl>
      </CardHeader>
      <CardContent className="px-2 sm:px-4">
        <ChartContainer config={config} className="aspect-auto h-56 w-full">
          <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="day"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={28}
              tickFormatter={(day: string) => formatDay(day)}
            />
            <YAxis
              width={36}
              tickLine={false}
              axisLine={false}
              allowDecimals={false}
              tickFormatter={(v: number) => formatNumber(v)}
            />
            <ChartTooltip
              cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
              content={<ChartTooltipContent indicator="line" labelFormatter={(_, p) => formatDay(p[0]?.payload.day)} />}
            />
            {shown.map((s, i) => (
              <Line
                key={s.key}
                dataKey={`s${i}`}
                type="monotone"
                stroke={`var(--color-s${i})`}
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--card)" }}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}
