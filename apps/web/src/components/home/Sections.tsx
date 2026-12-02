import Link from "next/link";
import { CURSEFORGE_URL, DISCORD_URL, DOCS, GITHUB_URL } from "@/components/site/links";
import { FAQ } from "./data";
import { HelloRotator } from "./HelloRotator";
import { Section, SectionHead } from "./SectionHead";

export function Community() {
  return (
    <Section>
      <div className="community reveal">
        <div>
          <h3>和玩家、作者一起玩。</h3>
          <p>分享你写的技能，反馈问题，看看别人让同伴干了些什么。</p>
          <div className="stats">
            <span>
              <span className="dot" />
              Discord
            </span>
          </div>
        </div>
        <div className="cta">
          <a className="btn btn-primary" href={DISCORD_URL} target="_blank" rel="noopener">
            加入 Discord
          </a>
          <a className="btn" href={GITHUB_URL} target="_blank" rel="noopener">
            GitHub
          </a>
        </div>
      </div>
    </Section>
  );
}

export function Languages() {
  return (
    <Section>
      <SectionHead eyebrow="多语言" title="用你习惯的语言跟它说话。" center>
        它听得懂模型听得懂的任何语言，回答也用同一种语言。
      </SectionHead>
      <HelloRotator />
    </Section>
  );
}

export function Faq() {
  return (
    <Section>
      <SectionHead eyebrow="常见问题" title="你可能想问" center />
      <div className="faq">
        {FAQ.map(([q, a], i) => (
          <details key={q} open={i === 0}>
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </Section>
  );
}

export function Closing() {
  return (
    <section className="closing gutter">
      <h2>召唤你的第一个同伴。</h2>
      <p>免费、开源，用你自己的 API Key。</p>
      <div className="cta">
        <a className="btn btn-primary btn-lg" href={CURSEFORGE_URL} target="_blank" rel="noopener">
          免费下载
        </a>
        <Link className="btn btn-lg" href={DOCS.href}>
          阅读文档
        </Link>
      </div>
    </section>
  );
}
