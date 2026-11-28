import { cssVars } from "./css-vars";
import { Section, SectionHead } from "./SectionHead";

/* 三张线稿插图都只是装饰，动画全在 CSS 里（scene-* 类） */

function ConfigScene() {
  return (
    <svg viewBox="0 0 240 150" aria-hidden="true">
      <rect className="hl-paper" x="40" y="22" width="160" height="100" rx="12" />
      <text className="hl-mono" x="56" y="36">
        设置 · 模型服务
      </text>
      <rect className="hl" x="56" y="44" width="128" height="16" rx="8" />
      <text className="hl-mono" x="64" y="56">
        sk-••••••••
      </text>
      <rect className="hl" x="56" y="68" width="84" height="14" rx="7" />
      <text className="hl-mono" x="62" y="79">
        DeepSeek ▾
      </text>
      <rect x="56" y="98" width="128" height="6" rx="3" fill="var(--line)" />
      <rect className="scene-bar" x="56" y="98" width="128" height="6" rx="3" fill="var(--accent)" />
      <g className="scene-key">
        <rect className="hl-paper" x="176" y="102" width="38" height="36" rx="8" />
        <text className="hl-text" x="189" y="125">
          G
        </text>
      </g>
    </svg>
  );
}

function SummonScene() {
  return (
    <svg viewBox="0 0 240 150" aria-hidden="true">
      <rect className="hl-paper" x="26" y="30" width="80" height="90" rx="12" />
      <circle className="scene-ping" cx="66" cy="75" r="18" fill="none" stroke="var(--accent)" strokeWidth="1.6" />
      <circle cx="66" cy="75" r="18" fill="var(--bg)" stroke="var(--accent)" strokeWidth="1.6" />
      <path className="hl-accent" d="M66 66v18M57 75h18" />
      <path className="hl" d="M114 75h34" strokeDasharray="4 5" />
      <circle r="3.5" fill="var(--accent)">
        <animateMotion dur="1.8s" repeatCount="indefinite" path="M114 75h34" />
      </circle>
      <g className="scene-pop">
        <use href="#mark" x="152" y="36" width="72" height="72" />
      </g>
    </svg>
  );
}

function TalkScene() {
  return (
    <svg viewBox="0 0 240 150" aria-hidden="true">
      <g className="scene-b1">
        <rect className="hl-paper" x="100" y="22" width="114" height="30" rx="15" />
        <text className="hl-text" x="114" y="42">
          去挖一组铁回来
        </text>
      </g>
      <g className="scene-b2">
        <rect className="hl" x="26" y="64" width="150" height="30" rx="15" />
        <text className="hl-mono" x="40" y="84">
          › 下到 y=16 矿层…
        </text>
      </g>
      <g className="scene-b3">
        <rect className="hl" x="26" y="104" width="120" height="30" rx="15" />
        <text className="hl-mono" x="40" y="124">
          › 挖到 64 个
        </text>
        <rect className="scene-caret" x="128" y="113" width="1.6" height="13" fill="var(--fg)" />
      </g>
    </svg>
  );
}

export function QuickStart() {
  return (
    <Section>
      <SectionHead eyebrow="快速开始" title="从下载到第一件差事，三步。">
        只需要一个模型服务的 API Key，不用装别的东西。
      </SectionHead>
      <ol className="steps">
        <li className="reveal" style={cssVars({ "--i": 0 })}>
          <div className="scene">
            <ConfigScene />
          </div>
          <div className="txt">
            <h3>配置模型</h3>
            <p>
              按 <kbd>G</kbd>（1.21.8 起为 <kbd>N</kbd>）打开面板，选模型服务，填入你自己的 API Key。
            </p>
          </div>
        </li>
        <li className="reveal" style={cssVars({ "--i": 1 })}>
          <div className="scene">
            <SummonScene />
          </div>
          <div className="txt">
            <h3>召唤同伴</h3>
            <p>点面板左栏的「+」召唤一个同伴，给它起个名字。可以同时养好几个。</p>
          </div>
        </li>
        <li className="reveal" style={cssVars({ "--i": 2 })}>
          <div className="scene">
            <TalkScene />
          </div>
          <div className="txt">
            <h3>开口说话</h3>
            <p>用自然语言告诉它想做的事；想让它多会一样本事，去技能库一键安装。</p>
          </div>
        </li>
      </ol>
    </Section>
  );
}
