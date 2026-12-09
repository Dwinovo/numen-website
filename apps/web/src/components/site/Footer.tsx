import Link from "next/link";
import { allKinds } from "@/server/kinds";
import { Brand } from "./Brand";
import {
  CURSEFORGE_URL,
  DISCORD_URL,
  DOCS,
  DOWNLOAD,
  GITHUB_URL,
  ICP_NUMBER,
  kindNav,
  MIIT_URL,
  PSB_ICON,
  PSB_NUMBER,
  PSB_URL,
} from "./links";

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
                <Link href={DOWNLOAD.href}>{DOWNLOAD.label}</Link>
              </li>
              <li>
                <External href={CURSEFORGE_URL}>CurseForge</External>
              </li>
              <li>
                <External href={GITHUB_URL}>GitHub</External>
              </li>
              <li>
                <Link href={DOCS.href}>开发者文档</Link>
              </li>
            </ul>
          </div>
          <div>
            <h4>交流</h4>
            <ul>
              <li>
                <External href={DISCORD_URL}>Discord</External>
              </li>
            </ul>
          </div>
        </div>
        {/* 底栏：两行都居中。上面是版权和站务链接（协议、隐私政策、投诉举报入口是规定要的），最下面是备案号（ICP 备案规定标在主页底部的中央），公安备案号紧跟在后面 */}
        <div className="footer-bottom">
          <div className="legal">
            <span>© 2026 言出法随</span>
            <Link href="/terms">用户协议</Link>
            <Link href="/privacy">隐私政策</Link>
            <Link href="/guidelines#report">投诉举报</Link>
          </div>
          <div className="beian">
            <External href={MIIT_URL}>{ICP_NUMBER}</External>
            {/* 公安备案：图标在前、备案号在后（平台要求的格式） */}
            <a className="psb" href={PSB_URL} target="_blank" rel="noreferrer">
              {/* biome-ignore lint/performance/noImgElement: 16px 的官方小图标，原图直接用，用不着 next/image */}
              <img src={PSB_ICON} alt="" width={15} height={16} />
              {PSB_NUMBER}
            </a>
          </div>
        </div>
        <div className="footer-word" aria-hidden="true">
          NUMEN
        </div>
      </div>
    </footer>
  );
}
