import Link from "next/link";
import { DOWNLOAD, kindNav } from "@/components/site/links";
import { NavIcon } from "@/components/site/NavIcon";
import { allKinds } from "@/server/kinds";
import { HERO_LEDE, HERO_WORDS } from "./data";
import { GameDemo } from "./GameDemo";
import { HeroRotator } from "./HeroRotator";
import { HeroStage } from "./HeroStage";

export function Hero() {
  // 「发现资源」进第一种资源的列表，跟页头下拉里的第一项是同一个地方
  const discover = kindNav(allKinds())[0];
  return (
    <section className="hero gutter">
      <div className="wrap">
        <HeroStage />
        <div className="hero-copy">
          {/* 大字舞台对读屏隐藏，所以把「言出法随」补进标题里，视觉上不显示 */}
          <h1>
            <span className="vh">言出法随：</span>你的 <span className="mc">Minecraft</span>{" "}
            {/* 「个人 ___ 智能体」不在中间断行，窄屏时整块换到下一行 */}
            <span className="nowrap">
              个人
              <HeroRotator words={HERO_WORDS} />
              智能体
            </span>
          </h1>
          <div className="cta">
            {discover && (
              <Link className="btn btn-primary btn-lg" href={discover.href}>
                <NavIcon name="discover" size={18} />
                发现资源
              </Link>
            )}
            <a className="btn btn-lg" href={DOWNLOAD.href} target="_blank" rel="noopener">
              <NavIcon name={DOWNLOAD.icon} size={18} />
              {DOWNLOAD.label}
            </a>
          </div>
          <p className="hero-lede">
            {/* 中文在任何字之间都能断行，按逗号分成短语、短语里不断行，就不会把「分享」这样的词拆到两行 */}
            {HERO_LEDE.split(/(?<=，)/).map((phrase) => (
              <span className="nowrap" key={phrase}>
                {phrase}
              </span>
            ))}
          </p>
        </div>

        <figure className="shot">
          <GameDemo />
        </figure>
      </div>
    </section>
  );
}
