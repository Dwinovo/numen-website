"use client";
import { useEffect, useState } from "react";
import { HELLOS } from "./data";

type Pos = "current" | "past" | "next";

/** 大号「你好」每 2.6 秒换一种语言，下面的按钮也能直接切。书写和淡出的动画在 CSS 里按 data-pos 播放 */
export function HelloRotator() {
  const [{ cur, prev }, setState] = useState<{ cur: number; prev: number | null }>({ cur: 0, prev: null });
  const show = (n: number) => setState((s) => (n === s.cur ? s : { cur: n, prev: s.cur }));

  // 每次换词（包括手动点按钮）都重新计时，免得刚点完就被自动切走
  useEffect(() => {
    const t = setTimeout(() => setState({ cur: (cur + 1) % HELLOS.length, prev: cur }), 2600);
    return () => clearTimeout(t);
  }, [cur]);

  const pos = (k: number): Pos => (k === cur ? "current" : k === prev ? "past" : "next");

  return (
    <>
      <div className="hello-stage">
        {HELLOS.map(([word, lang], k) => (
          <span className="hello-word" lang={lang} data-pos={pos(k)} aria-hidden={k !== cur} key={lang}>
            {word}
          </span>
        ))}
      </div>
      <div className="hello">
        {HELLOS.map(([, lang, name], k) => (
          <button
            className="hello-chip"
            type="button"
            data-on={k === cur ? "" : undefined}
            aria-pressed={k === cur}
            onClick={() => show(k)}
            key={lang}
          >
            {name}
          </button>
        ))}
      </div>
    </>
  );
}
