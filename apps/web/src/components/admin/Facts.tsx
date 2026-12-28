import type { ReactNode } from "react";

/** 详情页上的「名称：值」列表 */
export function Facts({ items }: { items: readonly (readonly [string, ReactNode] | false | null | undefined)[] }) {
  return (
    <dl className="grid grid-cols-[minmax(5rem,auto)_1fr] gap-x-6 gap-y-3 text-sm">
      {items
        .filter((item): item is readonly [string, ReactNode] => Boolean(item))
        .map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="min-w-0 break-words">{value}</dd>
          </div>
        ))}
    </dl>
  );
}
