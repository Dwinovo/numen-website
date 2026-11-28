/**
 * 首页的「游戏内界面」演示：canvas 画一块主世界，上面按游戏 GUI 的像素尺寸叠一个聊天面板，
 * 循环播放一段对话（让 Ember 做桶、砍树，砍树前先请求许可）。
 * 这是一段命令式的 DOM 动画，React 只提供挂载点；mount() 返回的函数会停掉所有计时器并清空 DOM。
 * 结构对应的样式在 src/styles/ngui.css。
 */
import { bodyPix, drawWorld, gridURL, headTex, PERSONAS, type PersonaId, SIDES, type SpriteName, sprites } from "./art";

/* ---------- 图标（12×12 线条） ---------- */

const IC = {
  plus: '<path d="M6 2.5v7M2.5 6h7"/>',
  search: '<circle cx="5.2" cy="5.2" r="3.2"/><path d="M7.6 7.6l2.5 2.5"/>',
  gear: '<circle cx="6" cy="6" r="1.6"/><path d="M6 1.6v1.3M6 9.1v1.3M1.6 6h1.3M9.1 6h1.3M2.9 2.9l.9.9M8.2 8.2l.9.9M2.9 9.1l.9-.9M8.2 3.8l.9-.9"/>',
  right: '<path d="M4.6 3l3 3-3 3"/>',
  left: '<path d="M7.7 2.4L4.1 6l3.6 3.6"/>',
  mic: '<rect x="4.3" y="1.5" width="3.4" height="5.6" rx="1.7"/><path d="M2.8 6a3.2 3.2 0 0 0 6.4 0M6 9.2v1.4"/>',
  up: '<path d="M6 9.5V2.8M3.2 5.5L6 2.7l2.8 2.8"/>',
  check: '<path d="M2.6 6.3l2.2 2.2 4.6-4.8"/>',
  spark: '<path d="M6 1.8c.4 2.3 1.5 3.6 4 4.2-2.5.6-3.6 1.9-4 4.2-.4-2.3-1.5-3.6-4-4.2 2.5-.6 3.6-1.9 4-4.2z"/>',
  pause: '<path d="M4.4 3.2v5.6M7.6 3.2v5.6"/>',
  axe: '<path d="M3 9.5l5-5"/><path d="M6.5 2.2c1.6-.2 3 .9 3.3 2.6L8 6.5 5.5 4z"/>',
} as const;

const ic = (name: keyof typeof IC, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 12 12">${IC[name]}</svg>`;

/* ---------- 片段模板（内容全是写死的，可以直接拼 HTML） ---------- */

/** 3D 方块头像，z 是边长（游戏像素） */
const av = (id: PersonaId, z: number) => {
  const t = headTex(id);
  const faces = SIDES.map((k) => `<i class="${k}" style="background-image:url(${t[k]})"></i>`).join("");
  return `<span class="av st-${PERSONAS[id].st}" style="--z:${z}px"><span class="persp"><span class="cube">${faces}</span></span><svg class="nring" viewBox="0 0 100 100"><rect x="4" y="4" width="92" height="92" rx="20" pathLength="100"/></svg><i class="ndot"></i></span>`;
};

/** 群聊头像：两张脸叠在一起 */
const avGroup = (a: PersonaId, b: PersonaId, z: number) =>
  `<span class="av grp" style="--z:${z}px"><img class="g1" src="${headTex(a).f}" alt=""><img class="g2" src="${headTex(b).f}" alt=""></span>`;

const HOTBAR: readonly (SpriteName | null)[] = ["sword", "pick", "axe", "log", "cobble", "torch", "bread", null, null];
const STACKS: Partial<Record<SpriteName, number>> = { log: 12, cobble: 64, torch: 23, bread: 9 };

/** 原版的快捷栏、血条、饥饿条和经验条 */
const hud = () => {
  const S = sprites();
  const slots = HOTBAR.map((it, i) => {
    const icon = it ? `<img src="${S[it]}" alt="">` : "";
    const n = it ? STACKS[it] : undefined;
    return `<div class="slot" style="left:${1 + i * 20}px">${icon}${n ? `<span class="c9">${n}</span>` : ""}</div>`;
  }).join("");
  return `<div class="hud"><div class="hearts">${`<img src="${S.heart}" alt="">`.repeat(10)}</div><div class="food">${`<img src="${S.food}" alt="">`.repeat(10)}</div>
    <div class="xp"><i style="width:62%"></i></div><div class="lvl">7</div>
    <div class="hotbar">${slots}<div class="hsel" style="left:19px"></div></div></div>`;
};

/** 左栏的同伴列表：[头像, 名字, 最近一句, 右侧角标（可含 HTML）] */
const ROWS: readonly (readonly [PersonaId | "camp", string, string, string])[] = [
  ["camp", "谷仓小队", "Ember：64 根白桦原木放进谷仓了", "12m"],
  ["ember", "Ember", "给你，桶在你背包里了", "now"],
  ["moss", "Moss", "收割成熟的小麦", "0:41"],
  ["kiri", "Kiri", "想挖箱子，可以吗？", '<span class="cnt w">?</span>'],
  ["juno", "Juno", "北边三百格有个村庄", '<span class="cnt">2</span>'],
];

const rowHTML = ([id, name, line, meta]: (typeof ROWS)[number]) => {
  const head = id === "camp" ? avGroup("ember", "moss", 18) : av(id, 18);
  const st = id === "camp" ? "idle" : PERSONAS[id].st;
  return `<div class="rrow${id === "ember" ? " sel" : ""}">${head}<span class="rt"><b>${name}</b><span class="rs s-${st}">${line}</span></span><span class="rm">${meta}</span></div>`;
};

const PLACEHOLDER = '<span class="ph">对 Ember 说…</span>';

const panel = () => `<div class="npanel"><div class="page chat">
  <div class="nside"><div class="shead"><span class="sbtn stog">${ic("left")}</span><span class="srch">${ic("search")}<span>搜索</span></span></div>
    <div class="roster">${ROWS.map(rowHTML).join("")}</div>
    <div class="sfoot"><span class="fbtn"><span class="fi">${ic("plus")}</span><span class="fl">新同伴</span></span><span class="fbtn"><span class="fi">${ic("gear")}</span><span class="fl">设置</span></span></div></div>
  <div class="cmain"><div class="chead">${av("ember", 14)}<b>Ember</b></div>
    <div class="msgwrap"><div class="msgs"></div></div>
    <div class="comp"><div class="cfield"><span class="cin">${PLACEHOLDER}</span><span class="cbtn"><span class="i-mic">${ic("mic")}</span><span class="i-send">${ic("up")}</span></span></div></div></div>
</div></div>`;

type StepState = "ok" | "run" | "wait";
interface Step {
  s: StepState;
  d: string;
  t?: string;
}
interface Trace {
  /** done / running / waiting，可带 open */
  state: string;
  steps: Step[];
  live?: string;
  dur?: string;
}

const stepHTML = (s: Step) =>
  `<div class="step s-${s.s}"><span class="si"><span class="spin"></span>${ic("check", "i-ok")}${ic("pause", "i-wait")}</span><span class="st-d">${s.d}</span><span class="st-t">${s.t ?? ""}</span></div>`;

/** 同伴执行任务时的「n 步」折叠块 */
const traceHTML = (
  m: Trace,
) => `<div class="trace ${m.state}"><div class="tr-head"><span class="tr-ic"><span class="spin"></span>${ic("spark", "i-done")}${ic("pause", "i-wait")}</span>
  <span class="tr-sum"><span class="sum-done">${m.steps.length} 步</span><span class="sum-live shimmer">${m.live ?? "思考中"}</span><span class="sum-wait">等你答复</span></span><span class="tr-t">${m.dur ?? ""}</span>${ic("right", "chev")}</div>
  <div class="coll"><div><div class="tr-body"><div class="nsteps">${m.steps.map(stepHTML).join("")}</div></div></div></div></div>`;

/** 挖方块前的许可卡片；允许后收起成一行摘要 */
const permHTML = () => `<div class="ncard pending"><div class="coll body open"><div><div class="cb">
  <div class="c-top">${ic("axe")}<span>挖方块</span></div><div class="c-title">想挖 橡木原木 ×6，可以吗？</div><div class="c-sub">门口那棵树 · 102, 64, -40</div>
  <div class="c-acts"><span class="nbtn">拒绝</span><span class="nbtn">以后都允许</span><span class="nbtn pri">允许</span></div></div></div></div>
  <div class="coll sum"><div><div class="cd">${ic("check", "pos")}<span>已允许一次</span><span class="nq">挖方块</span></div></div></div></div>`;

function need<T extends Element = HTMLElement>(root: ParentNode, selector: string): T {
  const el = root.querySelector<T>(selector);
  if (!el) throw new Error(`game demo: missing ${selector}`);
  return el;
}

/* ---------- 挂载 ---------- */

/** 面板宽高（游戏像素），窄屏时收起左栏 */
const PANEL = { wide: { w: 330, h: 236 }, narrow: { w: 236, h: 214 } };

export function mount(root: HTMLElement): () => void {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let disposed = false;
  const cancels = new Set<() => void>();
  const frames = new Set<number>();
  let clock: ReturnType<typeof setInterval> | undefined;
  let resizeTimer: ReturnType<typeof setTimeout> | undefined;

  root.innerHTML = `<canvas aria-hidden="true"></canvas><div class="ngui" data-theme="dark"><img class="fig" src="${gridURL(bodyPix(PERSONAS.ember.f))}" alt=""><span class="nt">Ember</span>${hud()}${panel()}</div>`;
  const gui = need(root, ".ngui");
  const panelEl = need(root, ".npanel");
  const fig = need(root, ".fig");
  const tag = need(root, ".nt");
  const hudEl = need(root, ".hud");
  const canvas = need<HTMLCanvasElement>(root, "canvas");
  const msgs = need(root, ".msgs");
  const cin = need(root, ".cin");
  const cfield = need(root, ".cfield");

  /** 等 ms 毫秒；卸载后立即以 false 结束，脚本据此退出。减少动态效果时不等待 */
  const wait = (ms: number) =>
    new Promise<boolean>((resolve) => {
      if (disposed) {
        resolve(false);
        return;
      }
      const cancel = () => {
        clearTimeout(id);
        resolve(false);
      };
      const id = setTimeout(
        () => {
          cancels.delete(cancel);
          resolve(!disposed);
        },
        reduceMotion ? 0 : ms,
      );
      cancels.add(cancel);
    });

  /** 下一帧再去掉 enter，让新消息有入场过渡 */
  const nextFrame = (fn: () => void) => {
    const id = requestAnimationFrame(() => {
      frames.delete(id);
      fn();
    });
    frames.add(id);
  };

  const add = (html: string) => {
    const d = document.createElement("div");
    d.className = "m enter";
    d.innerHTML = html;
    msgs.appendChild(d);
    nextFrame(() => nextFrame(() => d.classList.remove("enter")));
    return d;
  };
  const me = (t: string) => add(`<div class="nrow me"><div class="bub me">${t}</div></div>`);
  const her = (t: string) => add(`<div class="nrow"><div class="bub her">${t}</div></div>`);
  const trace = (m: Trace) => add(traceHTML(m));

  const setTrace = (d: HTMLElement, state: string, live?: string, dur?: string) => {
    const t = need(d, ".trace");
    t.className = `trace ${state}${t.classList.contains("open") ? " open" : ""}`;
    if (live) need(t, ".sum-live").textContent = live;
    if (dur) need(t, ".tr-t").textContent = dur;
  };
  const addStep = (d: HTMLElement, s: Step) => {
    const box = need(d, ".nsteps");
    box.insertAdjacentHTML("beforeend", stepHTML(s));
    need(d, ".sum-done").textContent = `${box.children.length} 步`;
    return box.lastElementChild as HTMLElement;
  };
  const okStep = (el: HTMLElement, t: string) => {
    el.className = "step s-ok";
    need(el, ".st-t").textContent = t;
  };
  const setOpen = (d: HTMLElement, open: boolean) => {
    need(d, ".trace").classList.toggle("open", open);
    need(d, ".coll").classList.toggle("open", open);
  };

  /** 在输入框里逐字打出玩家的话，再清空，像是按了回车 */
  async function type(text: string) {
    let typed = "";
    cin.textContent = "";
    cfield.classList.add("has", "focus");
    for (const ch of text) {
      typed += ch;
      cin.textContent = typed;
      if (!(await wait(70))) return false;
    }
    if (!(await wait(380))) return false;
    cin.innerHTML = PLACEHOLDER;
    cfield.classList.remove("has", "focus");
    return true;
  }

  async function run(): Promise<void> {
    msgs.innerHTML = "";
    // 开场先摆好上一轮的对话，不播入场动画
    me("帮我弄点铁，要做一个桶和一把剪刀。");
    trace({
      state: "done",
      steps: [
        { s: "ok", d: "走到基地东边的峡谷", t: "14s" },
        { s: "ok", d: "挖东边的铁矿脉", t: "31s" },
        { s: "ok", d: "把矿石放进高炉", t: "18s" },
      ],
      dur: "1:03",
    });
    her("拿到 12 个铁，正在门口的高炉里炼，大概一分钟。做桶和剪刀够了，还能剩 7 个。");
    for (const m of msgs.querySelectorAll(".m")) m.classList.remove("enter");

    if (!(await wait(1600)) || !(await type("炼好了顺手做个桶，再把门口那棵树砍了"))) return;
    me("炼好了顺手做个桶，再把门口那棵树砍了");
    if (!(await wait(500))) return;
    const tr = trace({ state: "running open", live: "等高炉炼完", steps: [], dur: "0:00" });
    setOpen(tr, true);
    let sec = 0;
    clock = setInterval(() => {
      if (tr.querySelector(".trace.running")) need(tr, ".tr-t").textContent = `0:${String(++sec).padStart(2, "0")}`;
    }, 1000);

    if (!(await wait(900))) return;
    let s = addStep(tr, { s: "run", d: "从高炉取出 3 个铁锭" });
    setTrace(tr, "running", "从高炉取出 3 个铁锭");
    if (!(await wait(1100))) return;
    okStep(s, "9s");
    s = addStep(tr, { s: "run", d: "合成一个桶" });
    setTrace(tr, "running", "合成一个桶");
    if (!(await wait(800))) return;
    okStep(s, "1s");
    s = addStep(tr, { s: "run", d: "砍门口的橡树" });
    setTrace(tr, "running", "砍门口的橡树");
    if (!(await wait(700))) return;

    // 砍树要先问：步骤挂起，弹出许可卡片，过一会儿「点」允许
    s.className = "step s-wait";
    setTrace(tr, "waiting");
    const card = add(permHTML());
    if (!(await wait(2200))) return;
    need(card, ".nbtn.pri").classList.add("press");
    if (!(await wait(260))) return;
    need(card, ".ncard").className = "ncard done";
    need(card, ".body").classList.remove("open");
    need(card, ".sum").classList.add("open");
    s.className = "step s-run";
    setTrace(tr, "running", "砍门口的橡树");
    if (!(await wait(1500))) return;
    okStep(s, "21s");
    s = addStep(tr, { s: "run", d: "把桶递给你" });
    setTrace(tr, "running", "把桶递给你");
    if (!(await wait(900))) return;
    okStep(s, "4s");
    clearInterval(clock);
    setTrace(tr, "done", undefined, "0:48");
    if (!(await wait(500))) return;
    setOpen(tr, false);
    her("给你，桶在你背包里了。橡木原木 6 根放进了门口的箱子，树苗也补种了。");

    // 减少动态效果时停在最终画面，不再循环
    if (reduceMotion) return;
    if (!(await wait(6000))) return;
    msgs.classList.add("out");
    if (!(await wait(450))) return;
    msgs.classList.remove("out");
    return run();
  }

  /** 按容器宽度算缩放比例，摆放面板、人物、快捷栏，并重画背景 */
  function layout() {
    const W = root.clientWidth;
    const narrow = W < 640;
    const { w: pw, h: ph } = narrow ? PANEL.narrow : PANEL.wide;
    const s = Math.min(1.9, (W - 16) / (pw + 8));
    const gw = W / s;
    const gh = Math.max(narrow ? ph + 78 : 0, (W * 9) / 16 / s);
    root.style.height = `${gh * s}px`;
    root.classList.toggle("narrow", narrow);
    gui.style.cssText = `width:${gw}px;height:${gh}px;transform:scale(${s});--s:${s}`;
    const top = Math.max(8, Math.round((gh - 50 - ph) / 2));
    panelEl.style.cssText = `width:${pw}px;height:${ph}px;left:${Math.round((gw - pw) / 2) + (narrow ? 0 : 40)}px;top:${top}px`;
    const figLeft = Math.round((gw - pw) / 2 + 40 - 70);
    const figTop = Math.round(gh - 120);
    fig.style.left = `${figLeft}px`;
    fig.style.top = `${figTop}px`;
    tag.style.cssText = `left:${figLeft + 11}px;top:${figTop - 13}px`;
    hudEl.style.cssText = `left:${(gw - 182) / 2}px;top:${gh - 46}px`;
    drawWorld(canvas, W, gh * s);
  }

  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layout, 120);
  };

  layout();
  window.addEventListener("resize", onResize);
  void run();

  return () => {
    disposed = true;
    for (const cancel of cancels) cancel();
    cancels.clear();
    for (const id of frames) cancelAnimationFrame(id);
    frames.clear();
    clearInterval(clock);
    clearTimeout(resizeTimer);
    window.removeEventListener("resize", onResize);
    root.replaceChildren();
    root.classList.remove("narrow");
    root.style.removeProperty("height");
  };
}
