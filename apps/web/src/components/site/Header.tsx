import { AccountMenu } from "@/components/site/AccountMenu";
import { allKinds } from "@/server/kinds";
import { Brand } from "./Brand";
import { HEADER_LINKS } from "./brands";
import { HeaderBar, MainNav } from "./HeaderNav";
import { IconLinks } from "./IconLinks";
import { kindNav, NAV, PUBLISH } from "./links";

/** 全站页头。本身不读请求信息，账号区在浏览器里取登录状态，所以页面可以整页静态缓存 */
export function Header() {
  // 资源类型是静态配置，加一种新类型，「发现资源」里自动多一项
  const resources = kindNav(allKinds());
  return (
    <header className="site-header gutter">
      <HeaderBar resources={resources} links={NAV} publish={PUBLISH}>
        <Brand label="言出法随 首页" />
        <MainNav resources={resources} links={NAV} />
        <div className="header-actions">
          <IconLinks links={HEADER_LINKS} className="header-icon" />
          <AccountMenu />
        </div>
      </HeaderBar>
    </header>
  );
}
