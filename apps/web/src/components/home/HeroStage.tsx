"use client";
import { useEffect, useRef } from "react";
import { cssVars } from "./css-vars";
import { FLYERS } from "./data";

const ECHO_TEXT = Array(10).fill("Numen").join(" ");
const ECHO_ROWS = [-2, -1, 1, 2] as const;
const LETTERS = [..."言出法随"];

/** 每个方块沿一条倾斜的椭圆绕大字转：a 起始角、s 角速度（π/秒）、rx/ry/cy 是占舞台的百分比 */
const ORBITS = [
  { a: 0.2, s: 0.16, rx: 26, ry: 34, cy: 46 },
  { a: 1.9, s: -0.12, rx: 40, ry: 30, cy: 52 },
  { a: 3.1, s: 0.1, rx: 44, ry: 22, cy: 48 },
  { a: 4.2, s: -0.14, rx: 33, ry: 36, cy: 50 },
  { a: 5.0, s: 0.09, rx: 47, ry: 28, cy: 44 },
  { a: 2.6, s: 0.13, rx: 20, ry: 38, cy: 54 },
];

/** 首页顶部的大字舞台：描边字跑马灯、绕圈的方块、点一下会跳的「言出法随」。整块只是装饰，对读屏隐藏 */
export function HeroStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const flyers = Array.from(stage.querySelectorAll<HTMLElement>(".hero-flyer"));
    const t0 = performance.now();
    const place = (now: number) => {
      const t = (now - t0) / 1000;
      flyers.forEach((el, i) => {
        const o = ORBITS[i];
        if (!o) return;
        const ang = o.a + t * o.s * Math.PI;
        // 椭圆的下半圈离观众更近：放大、压在字的上面
        const depth = Math.sin(ang);
        const wobble = Math.sin(t * 1.7 + i) * 1.5;
        el.style.left = `${50 + o.rx * Math.cos(ang)}%`;
        el.style.top = `${o.cy + o.ry * depth * 0.9 + wobble}%`;
        el.style.transform = `translate(-50%, -50%) scale(${(0.92 + depth * 0.16).toFixed(3)}) rotate(${(Math.cos(ang) * 10).toFixed(1)}deg)`;
        el.style.zIndex = depth > 0 ? "30" : "10";
      });
    };
    // 减少动态效果时只摆一次，停在散开的位置
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      place(t0 + 1500);
      return;
    }
    let frame = requestAnimationFrame(function loop(now) {
      place(now);
      frame = requestAnimationFrame(loop);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const word = wordRef.current;
    if (!word) return;
    // 点到哪个字哪个字跳一下；先移除再强制重排，连点也能重新播放
    const onClick = (e: MouseEvent) => {
      const letter = e.target instanceof Element ? e.target.closest<HTMLElement>(".hero-letter") : null;
      if (!letter) return;
      letter.classList.remove("jump");
      void letter.offsetWidth;
      letter.classList.add("jump");
    };
    word.addEventListener("click", onClick);
    return () => word.removeEventListener("click", onClick);
  }, []);

  return (
    <div className="hero-stage" aria-hidden="true" ref={stageRef}>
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
      {FLYERS.map((f, i) => (
        <div className="hero-flyer" key={f.id}>
          <div className="hero-flyer-in" style={cssVars({ "--i": i })}>
            {f.halo ? (
              <span className="hero-halo" />
            ) : (
              <span className="trail">
                <i />
                <i />
              </span>
            )}
            <span
              className="hero-mascot"
              style={cssVars({
                "--g1": f.top[0],
                "--g2": f.top[1],
                "--g3": f.top[2],
                "--d1": f.side[0],
                "--d2": f.side[1],
                "--d3": f.side[2],
              })}
            >
              <svg viewBox="0 0 100 100" aria-hidden="true">
                <use href="#mark" />
              </svg>
            </span>
          </div>
        </div>
      ))}
      <div className="hero-word-wrap">
        <div className="hero-word cjk" ref={wordRef}>
          {LETTERS.map((c, i) => (
            <span className="hero-letter-drop" style={cssVars({ "--i": i })} key={c}>
              <span className="hero-letter">{c}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
