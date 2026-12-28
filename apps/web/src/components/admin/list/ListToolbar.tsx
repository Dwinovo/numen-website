"use client";
import { Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { listHref } from "@/components/admin/list/params";
import { Button } from "@/components/admin/ui/button";
import { Input } from "@/components/admin/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/admin/ui/select";

export interface ListFilter {
  /** 地址参数名 */
  name: string;
  label: string;
  /** 给了 group 的选项按组显示（连续的同组选项放在一个组标题下） */
  options: readonly { value: string; label: string; group?: string }[];
}

/** 把选项按连续的 group 分段 */
function groupsOf(options: ListFilter["options"]) {
  const groups: { label: string | undefined; options: ListFilter["options"][number][] }[] = [];
  for (const o of options) {
    const last = groups.at(-1);
    if (last && last.label === o.group) last.options.push(o);
    else groups.push({ label: o.group, options: [o] });
  }
  return groups;
}

/** 下拉里「全部」那一项的值：Select 不能用空字符串当值 */
const ALL = "__all";

/**
 * 列表顶上的筛选栏：搜索框（回车生效）和几个下拉筛选（选了就生效），都改地址参数、回到第一页。
 * 条件由页面给出，这里不认识任何具体列表
 */
export function ListToolbar({
  search,
  filters = [],
}: {
  search?: { placeholder: string };
  filters?: readonly ListFilter[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const current = Object.fromEntries(params.entries());
  const [q, setQ] = useState(current.q ?? "");
  const go = (patch: Record<string, string | undefined>) =>
    startTransition(() => router.push(listHref(pathname, current, patch)));
  const active = Boolean(current.q) || filters.some((f) => current[f.name]);

  return (
    <div className="flex flex-wrap items-center gap-2" data-pending={pending || undefined}>
      {search && (
        <search className="relative w-full sm:w-64">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              go({ q: q.trim() || undefined });
            }}
          >
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              className="h-9 pl-8"
              placeholder={search.placeholder}
              aria-label={search.placeholder}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </form>
        </search>
      )}
      {filters.map((f) => (
        <Select
          key={f.name}
          value={current[f.name] ?? ALL}
          onValueChange={(value) => go({ [f.name]: value === ALL ? undefined : value })}
        >
          <SelectTrigger className="min-w-32" aria-label={f.label}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>全部{f.label}</SelectItem>
            {groupsOf(f.options).map((g) => (
              <SelectGroup key={g.label ?? g.options[0]!.value}>
                {g.label && <SelectLabel>{g.label}</SelectLabel>}
                {g.options.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      ))}
      {active && (
        <Button
          variant="ghost"
          size="sm"
          className="h-9"
          onClick={() => {
            setQ("");
            go({ q: undefined, ...Object.fromEntries(filters.map((f) => [f.name, undefined])) });
          }}
        >
          清除条件
          <X />
        </Button>
      )}
      {pending && <span className="text-xs text-muted-foreground">加载中…</span>}
    </div>
  );
}
