import { AccountMenu } from "@/components/site/AccountMenu";
import { allKinds } from "@/server/kinds";
import { Brand } from "./Brand";
import { HeaderBar, MainNav } from "./HeaderNav";
import { kindNav, NAV } from "./links";

/** 全站页头。本身不读请求信息，账号区在浏览器里取登录状态，所以页面可以整页静态缓存 */
export function Header() {
  // 资源类型是静态配置，加一种新类型，导航自动多一项
  const items = [...kindNav(allKinds()), ...NAV];
  return (
    <header className="site-header gutter">
      <HeaderBar items={items}>
        <Brand label="言出法随 首页" />
        <MainNav items={items} />
        <div className="header-actions">
          <AccountMenu />
        </div>
      </HeaderBar>
    </header>
  );
}
