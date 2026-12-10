import Link from "next/link";
import { DocLink } from "@/components/legal/DocLink";
import { LEGAL_DOCS, REPORT_HREF } from "@/components/legal/docs";
import { ICP_NUMBER, ISSUES_URL, MIIT_URL, PSB_ICON, PSB_NUMBER, PSB_URL } from "./links";

function External({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} target="_blank" rel="noopener">
      {children}
    </a>
  );
}

/** 全站页脚：只放站务链接和备案号。站内页面的入口都在顶部导航里，这里不再列 */
export function Footer() {
  return (
    <footer className="site-footer gutter">
      <div className="wrap">
        {/* 底栏：两行都居中。上面是版权和站务链接（站务文件取自 legal/docs.ts 的登记表；协议、隐私政策、投诉举报入口是规定要的，问题反馈是同一类），最下面是备案号（ICP 备案规定标在主页底部的中央），公安备案号紧跟在后面 */}
        <div className="footer-bottom">
          <div className="legal">
            <span>© 2026 言出法随</span>
            {LEGAL_DOCS.map((doc) => (
              <DocLink key={doc.href} doc={doc} />
            ))}
            <Link href={REPORT_HREF}>投诉举报</Link>
            <External href={ISSUES_URL}>问题反馈</External>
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
      </div>
    </footer>
  );
}
