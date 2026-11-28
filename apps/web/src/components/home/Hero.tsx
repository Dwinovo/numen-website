import Link from "next/link";
import { CURSEFORGE_URL } from "@/components/site/links";
import { HERO_TAGS, RUNS_ON } from "./data";
import { GameDemo } from "./GameDemo";
import { HeroStage } from "./HeroStage";

export function Hero() {
  return (
    <section className="hero gutter">
      <div className="wrap">
        <HeroStage />
        <div className="hero-copy">
          {/* 大字舞台对读屏隐藏，所以把「言出法随」补进标题里，视觉上不显示 */}
          <h1>
            <span className="vh">言出法随：</span>你的 <span className="mc">Minecraft</span> 个人智能体
          </h1>
          <p>召唤一个住在你存档里的同伴。像聊天一样吩咐它挖矿、盖房、屠龙，它自己想办法，干完回来跟你说。</p>
          <div className="chips">
            {HERO_TAGS.map((t) => (
              <span className="chip" key={t}>
                {t}
              </span>
            ))}
          </div>
          <div className="cta">
            <a className="btn btn-primary btn-lg" href={CURSEFORGE_URL} target="_blank" rel="noopener">
              免费下载
            </a>
            <Link className="btn btn-lg" href="/skills">
              浏览技能库
            </Link>
          </div>
        </div>

        <figure className="shot">
          <GameDemo />
          <figcaption>游戏内界面 · 对话是示例</figcaption>
        </figure>

        <section className="strip" aria-labelledby="runs-on">
          <h2 id="runs-on">运行在</h2>
          <ul>
            {RUNS_ON.map(([b, s]) => (
              <li key={b}>
                <b>{b}</b>
                <span>{s}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
