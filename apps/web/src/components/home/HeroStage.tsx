"use client";
import { animate } from "motion";
import { useEffect, useRef } from "react";
import { cssVars } from "./css-vars";
import { HeroBuddy } from "./HeroBuddy";
import { SPRING } from "./motion";

const ECHO_TEXT = Array(10).fill("Numen").join(" ");
const ECHO_ROWS = [-2, -1, 1, 2] as const;
const LETTERS = [..."言出法随"];
/** 每个字晚上一个多久开始落 */
const STAGGER = 0.07;

/**
 * 首页顶部的大字舞台，从下到上：巨大的品牌方块（上下截断）、「Numen」描边字跑马灯、「言出法随」、在字下面打滚的小方块。
 * 整块只是装饰，对读屏隐藏。
 * 字的落下、悬停、点击跳起都是弹簧（Motion），被打断时从当前的位置和速度接着走，不会跳。
 */
export function HeroStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const word = wordRef.current;
    const aura = stage?.querySelector<SVGSVGElement>(".hero-aura svg");
    if (!stage || !word) return;
    const drops = [...word.querySelectorAll<HTMLElement>(".hero-letter-drop")];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    // 等这几个字用的字体真的下完再开始落：中文字体按字分块按需下载，不等的话会先用系统字体落、中途换字形。
    // 最多等 2.5 秒；等的时候字和方块都是透明的（CSS 里舞台没有 data-ready 时藏着）
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      if (reduce) {
        stage.dataset.ready = "";
        return;
      }
      for (const el of drops) el.style.opacity = "0";
      if (aura) aura.style.opacity = "0";
      stage.dataset.ready = "";
      drops.forEach((el, i) => {
        const tilt = (i - (drops.length - 1) / 2) * 6;
        animate(el, { opacity: [0, 1] }, { duration: 0.3, delay: 0.12 + i * STAGGER });
        animate(
          el,
          { y: ["-70%", "0%"], rotate: [tilt, 0], scale: [1.2, 1] },
          { ...SPRING.drop, delay: 0.12 + i * STAGGER },
        );
      });
      const lastLetterAt = 0.12 + (drops.length - 1) * STAGGER;
      // 字落定时，巨大的方块从字后面被挤出来：先压扁，再弹开到原样（整体有多淡、多糊在 CSS 里定）
      if (aura) {
        const delay = lastLetterAt + 0.25;
        animate(aura, { opacity: [0, 1] }, { duration: 0.5, delay });
        animate(aura, { scaleX: [0.72, 1], scaleY: [0.4, 1] }, { ...SPRING.squeeze, delay });
      }
      word.dispatchEvent(new CustomEvent("hero:landing", { detail: { at: lastLetterAt } }));
    };
    const timer = window.setTimeout(start, 2500);
    const letter = word.querySelector<HTMLElement>(".hero-letter");
    if (letter) document.fonts.load(getComputedStyle(letter).font, LETTERS.join("")).then(start, start);
    else start();

    if (reduce) return () => window.clearTimeout(timer);

    // 悬停：判定挂在不动的外层上，只移动里面的字，鼠标停在字的边缘也不会来回抽搐
    const lift = (el: HTMLElement, on: boolean) => {
      const inner = el.querySelector<HTMLElement>(".hero-letter");
      if (inner) animate(inner, { y: on ? "-6%" : "0%", rotate: on ? -3 : 0 }, SPRING.hover);
    };
    // 点一下跳起来：一整段动作，起点是当前的样子（null），终点一定是原样。
    // 连点时后一下从当前样子接着跳，不会停在半路被压窄的样子；跳完如果鼠标还在字上，接着抬起
    const jump = (el: HTMLElement) => {
      const inner = el.querySelector<HTMLElement>(".hero-letter");
      if (!inner) return;
      animate(
        inner,
        {
          y: [null, "-32%", "3%", "0%"],
          rotate: [null, -8, 1.5, 0],
          scaleX: [null, 0.92, 1.06, 1],
          scaleY: [null, 1.08, 0.95, 1],
        },
        { duration: 0.62, times: [0, 0.32, 0.72, 1], ease: ["easeOut", "easeIn", "backOut"] },
      ).then(() => {
        if (el.matches(":hover")) lift(el, true);
      });
    };
    const handlers = drops.map((el) => {
      const enter = () => lift(el, true);
      const leave = () => lift(el, false);
      const click = () => jump(el);
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointerleave", leave);
      el.addEventListener("click", click);
      return () => {
        el.removeEventListener("pointerenter", enter);
        el.removeEventListener("pointerleave", leave);
        el.removeEventListener("click", click);
      };
    });
    return () => {
      window.clearTimeout(timer);
      for (const off of handlers) off();
    };
  }, []);

  return (
    <div className="hero-stage" aria-hidden="true" ref={stageRef}>
      <div className="hero-aura">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <use href="#mark" />
        </svg>
      </div>
      <div className="hero-echoes">
        {ECHO_ROWS.map((row) => (
          <div className="hero-echo" data-row={row} style={cssVars({ "--row": row })} key={row}>
            <div className="hero-echo-track">
              <span>{ECHO_TEXT}</span>
              <span>{ECHO_TEXT}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="hero-word-wrap">
        <div className="hero-word cjk" ref={wordRef}>
          {LETTERS.map((c) => (
            <span className="hero-letter-drop" key={c}>
              <span className="hero-letter">{c}</span>
            </span>
          ))}
          <HeroBuddy wordRef={wordRef} />
        </div>
      </div>
    </div>
  );
}
