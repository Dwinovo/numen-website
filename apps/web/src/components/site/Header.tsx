import { AccountMenu } from "@/components/site/AccountMenu";
import { Brand } from "./Brand";
import { HeaderBar, MainNav } from "./HeaderNav";

/** 全站页头。本身不读请求信息，账号区在浏览器里取登录状态，所以页面可以整页静态缓存 */
export function Header() {
  return (
    <header className="site-header gutter">
      <HeaderBar>
        <Brand label="言出法随 首页" />
        <MainNav />
        <div className="header-actions">
          <AccountMenu />
        </div>
      </HeaderBar>
    </header>
  );
}
