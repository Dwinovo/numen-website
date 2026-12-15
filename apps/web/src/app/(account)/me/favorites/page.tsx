import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/account/ui";
import { ResourceList } from "@/components/catalog/ResourceList";
import { favoritesOf } from "@/server/catalog";
import { kindByKey } from "@/server/kinds";
import { requireViewer } from "@/server/session";

export const metadata: Metadata = { title: "我的收藏 · 言出法随", robots: { index: false } };

/** 一页最多列这么多（和公开主页一样），再多的以后做分页 */
const MAX_SHOWN = 48;

/** 自己收藏的资源，最近收藏的在前。卡片和资源列表页同一种 */
export default async function MyFavoritesPage() {
  const viewer = await requireViewer("/me/favorites");
  const favorites = await favoritesOf(viewer.userId, MAX_SHOWN);

  return (
    <>
      <PageHead title="我的收藏" />
      {favorites.items.length === 0 ? (
        <Empty>还没有收藏</Empty>
      ) : (
        <ResourceList kindOf={kindByKey} cards={favorites.items} now={new Date()} />
      )}
    </>
  );
}
