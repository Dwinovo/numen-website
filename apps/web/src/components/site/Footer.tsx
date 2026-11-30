import Link from "next/link";
import { allKinds } from "@/server/kinds";
import { Brand } from "./Brand";
import { CURSEFORGE_URL, DISCORD_URL, DOCS_URL, GITHUB_URL, ICP_NUMBER, kindNav, MIIT_URL, QQ_GROUP } from "./links";

function External({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener">
      {children}
    </a>
  );
}

export function Footer() {
  return (
    <footer className="site-footer gutter">
      <div className="wrap">
        <div className="cols">
          <div className="about">
            <Brand />
            <p>运行在 Minecraft 里的具身智能体。模组开源免费，技能与插件由社区共同维护。</p>
          </div>
          <div>
            <h4>社区</h4>
            <ul>
              {kindNav(allKinds()).map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
              <li>
                <Link href="/publish">发布资源</Link>
              </li>
            </ul>
          </div>
          <div>
            <h4>下载与源码</h4>
            <ul>
              <li>
                <External href={CURSEFORGE_URL}>CurseForge</External>
              </li>
              <li>
                <External href={GITHUB_URL}>GitHub</External>
              </li>
              <li>
                <External href={DOCS_URL}>开发者文档</External>
              </li>
            </ul>
          </div>
          <div>
            <h4>交流</h4>
            <ul>
              <li>
                QQ 群 <span className="mono">{QQ_GROUP}</span>
              </li>
              <li>
                <External href={DISCORD_URL}>Discord</External>
              </li>
            </ul>
          </div>
        </div>
        <div className="legal">
          <span>© 2026 北流市炬行软件开发工作室</span>
          <External href={MIIT_URL}>{ICP_NUMBER}</External>
          <Link href="/terms">用户协议</Link>
          <Link href="/privacy">隐私政策</Link>
          <Link href="/guidelines">社区规范</Link>
          <Link href="/guidelines#report">投诉举报</Link>
          <span>模组代码 LGPL-3.0</span>
        </div>
        <div className="footer-word" aria-hidden="true">
          NUMEN
        </div>
      </div>
    </footer>
  );
}
