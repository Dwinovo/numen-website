import Link from "next/link";
import { DOCS, DOWNLOAD } from "@/components/site/links";
import { FAQ } from "./data";
import { Section, SectionHead } from "./SectionHead";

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

/** 收尾：一句召唤和两个入口 */
export function Finale() {
  return (
    <section className="finale gutter">
      <h2 className="reveal">召唤你的第一个同伴。</h2>
      <div className="cta">
        <Link className="btn btn-primary btn-lg" href={DOWNLOAD.href}>
          免费下载
        </Link>
        <Link className="btn btn-lg" href={DOCS.href}>
          阅读文档
        </Link>
      </div>
    </section>
  );
}
