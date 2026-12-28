import type { Metadata } from "next";
import Link from "next/link";
import { SiteDocument } from "@/components/site/SiteDocument";

export const metadata: Metadata = { title: "页面不存在 · 言出法随", robots: { index: false } };

/**
 * 没有匹配任何路由时的 404。应用有站点和管理后台两个根布局，没有一个共同的布局可以放 not-found，
 * 所以按 Next 的约定放在这里（next.config 里开了 experimental.globalNotFound），用前台的外壳
 */
export default function GlobalNotFound() {
  return (
    <SiteDocument>
      <main className="gutter">
        <div className="wrap empty mt-12">
          <p>这个页面不存在，可能已经被移走或删除。</p>
          <Link className="btn btn-primary" href="/">
            回到首页
          </Link>
        </div>
      </main>
    </SiteDocument>
  );
}
