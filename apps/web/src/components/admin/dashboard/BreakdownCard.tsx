"use client";
import { formatNumber } from "@/components/admin/labels";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/admin/ui/tabs";

interface View {
  tab: string;
  metric: string;
  rows: readonly { label: string; count: number }[];
}

/** 一种拆法的排行：每行一条按占比画的浅色底条，右边是数和占比 */
function Ranking({ rows }: { rows: View["rows"] }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-muted-foreground">这段时间还没有数据</p>;
  const total = rows.reduce((sum, r) => sum + r.count, 0);
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="grid gap-1">
      {rows.map((r) => (
        <li key={r.label} className="relative flex items-center gap-3 rounded-md px-2 py-1.5 text-sm">
          <span
            className="absolute inset-y-0 left-0 rounded-md bg-primary/12"
            style={{ width: `${(r.count / max) * 100}%` }}
            aria-hidden="true"
          />
          <span className="relative min-w-0 flex-1 truncate" title={r.label}>
            {r.label}
          </span>
          <span className="relative font-medium tabular-nums">{formatNumber(r.count)}</span>
          <span className="relative w-11 text-right text-xs tabular-nums text-muted-foreground">
            {total > 0 ? `${Math.round((r.count / total) * 100)}%` : "—"}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** 一个指标按维度拆开的排行卡片；有几种拆法（比如设备的类型、系统、浏览器）时分标签页 */
export function BreakdownCard({ title, views }: { title: string; views: readonly View[] }) {
  const [first] = views;
  if (!first) return null;
  if (views.length === 1) {
    return (
      <Card className="gap-4">
        <CardHeader>
          <CardTitle className="text-sm">{title}</CardTitle>
          <CardDescription className="text-xs">按{first.metric}排</CardDescription>
        </CardHeader>
        <CardContent>
          <Ranking rows={first.rows} />
        </CardContent>
      </Card>
    );
  }
  return (
    <Card className="gap-4">
      <Tabs defaultValue={first.tab} className="gap-4">
        <CardHeader>
          <CardTitle className="text-sm">{title}</CardTitle>
          <CardDescription className="text-xs">按{first.metric}排</CardDescription>
          <CardAction>
            <TabsList className="h-8">
              {views.map((v) => (
                <TabsTrigger key={v.tab} value={v.tab} className="px-2 text-xs">
                  {v.tab}
                </TabsTrigger>
              ))}
            </TabsList>
          </CardAction>
        </CardHeader>
        <CardContent>
          {views.map((v) => (
            <TabsContent key={v.tab} value={v.tab}>
              <Ranking rows={v.rows} />
            </TabsContent>
          ))}
        </CardContent>
      </Tabs>
    </Card>
  );
}
