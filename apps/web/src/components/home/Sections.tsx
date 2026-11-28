import { CURSEFORGE_URL, DISCORD_URL, DOCS_URL, GITHUB_URL, QQ_GROUP } from "@/components/site/links";
import { FAQ, PLUGINS, SAYINGS, VERSIONS } from "./data";
import { HelloRotator } from "./HelloRotator";
import { Section, SectionHead } from "./SectionHead";
import { SkillJobs } from "./SkillJobs";

export function Skills() {
  return (
    <Section>
      <SectionHead eyebrow="技能" title="给它一份差事，再给它一篇攻略。">
        技能是一篇 Markdown 文档，只在相关任务时才加载。社区里任何人都能写，安装只要一条命令。
      </SectionHead>
      <SkillJobs />
    </Section>
  );
}

export function Plugins() {
  return (
    <Section>
      <SectionHead eyebrow="插件" title="让它学会用其他模组。">
        插件给智能体注册新的 Lua API。这些插件已经在仓库里，可以当作写插件的模板。
      </SectionHead>
      <div className="logo-grid reveal">
        {PLUGINS.map((p) => (
          <a href={p.url} target="_blank" rel="noopener" key={p.dir}>
            <b>{p.title}</b>
            <span>{p.mod}</span>
          </a>
        ))}
      </div>
    </Section>
  );
}

export function Community() {
  return (
    <Section>
      <div className="community reveal">
        <div>
          <h3>和玩家、作者一起玩。</h3>
          <p>分享你写的技能，反馈问题，看看别人让同伴干了些什么。</p>
          <div className="stats">
            <span>
              QQ 群 <b className="mono">{QQ_GROUP}</b>
            </span>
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

export function Sayings() {
  return (
    <Section>
      <SectionHead eyebrow="玩家常说的话 · 示例" title="想到什么，就说什么。" center />
      {/* 每行内容重复一遍，跑马灯滚到一半时无缝接上 */}
      <div className="marquee">
        {SAYINGS.map((row, r) => (
          <div className="marquee-track" data-reverse={r === 1 ? "" : undefined} key={row[0]?.[0]}>
            {[...row, ...row].map(([text, skill], i) => (
              <div className="say" key={`${text}-${i < row.length ? "a" : "b"}`} aria-hidden={i >= row.length}>
                <b>{text}</b>
                <span>{skill}</span>
              </div>
            ))}
          </div>
        ))}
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

export function Compat() {
  return (
    <Section>
      <SectionHead eyebrow="兼容性" title="你在哪个版本玩，它就在哪个版本等你。" />
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>MINECRAFT 版本</th>
              <th>加载器</th>
              <th>JAVA</th>
            </tr>
          </thead>
          <tbody>
            {VERSIONS.map(([mc, loaders, java]) => (
              <tr key={mc}>
                <td className="mono">{mc}</td>
                <td>{loaders}</td>
                <td className="mono">{java}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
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
        <a className="btn btn-lg" href={DOCS_URL} target="_blank" rel="noopener">
          阅读文档
        </a>
      </div>
    </section>
  );
}
