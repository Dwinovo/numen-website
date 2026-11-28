import Image from "next/image";
import { Section, SectionHead } from "./SectionHead";

/** 终端里的一段：纯文本，或 [高亮类名, 文本]。类名 c 注释、k 关键字、s 字符串、ok 成功 */
type Seg = string | readonly ["c" | "k" | "s" | "ok", string];

/** .term 是 white-space: pre，换行必须是真的 \n，所以按行拼，别交给 JSX 折叠空白 */
function Term({ lines }: { lines: readonly (readonly Seg[])[] }) {
  return (
    <div className="term">
      {lines.flatMap((line, i) => [
        i > 0 ? "\n" : "",
        ...line.map((seg, j) =>
          typeof seg === "string" ? (
            seg
          ) : (
            // biome-ignore lint/suspicious/noArrayIndexKey: 终端内容写死，顺序不会变
            <span className={seg[0]} key={`${i}-${j}`}>
              {seg[1]}
            </span>
          ),
        ),
      ])}
    </div>
  );
}

const LUA: readonly (readonly Seg[])[] = [
  [["c", "-- 模型为「挖一组铁」写的程序（节选）"]],
  [["k", "local"], " ore = scan.blocks{ id = ", ["s", '"iron_ore"'], ", radius = ", ["s", "32"], " }"],
  [["k", "for"], " _, pos ", ["k", "in"], " ipairs(ore) ", ["k", "do"]],
  ["  move.to(pos)"],
  ["  equip.best_tool(", ["s", '"pickaxe"'], ")"],
  ["  dig.block(pos)"],
  ["  ", ["k", "if"], " inventory.count(", ["s", '"raw_iron"'], ") >= ", ["s", "64"], " ", ["k", "then break end"]],
  [["k", "end"]],
  [["ok", "✓ 64 raw_iron · 41 步 · 2 分 18 秒"]],
];

const MCP: readonly (readonly Seg[])[] = [
  [["c", "# 任意支持 MCP 的客户端"]],
  [["ok", ">"], " claude   ", ["ok", ">"], " codex   ", ["ok", ">"], " cursor"],
  [],
  [["k", "numen"], " 已连接 · 127.0.0.1"],
  ["工具：scan, move, dig, place, craft, chat …"],
  [["c", "API Key 只保存在你的电脑上"]],
];

const MEMORY: readonly (readonly [string, string])[] = [
  ["工具箱（铁镐、火把）", "-12, 64, 30"],
  ["熔炉 ×3", "-10, 64, 28"],
  ["主人的床", "-15, 65, 33"],
  ["下界传送门", "40, 70, -8"],
];

export function Features() {
  return (
    <Section>
      <SectionHead eyebrow="为什么不一样" title="它是这个世界里的真玩家。">
        挖掘有真实的速度和工具判定，战斗有真实的冷却和暴击，会被苦力怕炸，也能打开任何机器的界面。
      </SectionHead>
      <div className="feature reveal">
        <div className="ftxt">
          <h3>一次调用，连续完成数十步</h3>
          <p>模型不是一步一步点按钮，而是写一段在沙箱里运行的 Lua 程序，把感知、移动、挖掘、建造这些原子动作串起来。</p>
          <ul>
            <li>失败原因会用自然语言反馈给模型</li>
            <li>它在试错中越玩越熟练</li>
          </ul>
        </div>
        <div className="fart">
          <Term lines={LUA} />
        </div>
      </div>
      <div className="feature flip reveal">
        <div className="ftxt">
          <h3>就在你的世界里干活</h3>
          <p>峡谷和岩浆拦不住它：搭桥、搭柱、挖隧道、游泳。受伤了自己吃东西，死了掉落照旧，缓一会儿在你身边重生。</p>
        </div>
        <div className="fart">
          <div className="photo">
            <Image
              src="/images/numen-hero.webp"
              alt="Minecraft 草地上，几名玩家围着一座正在建造的木屋，蓝色线框勾出房子完成后的样子"
              fill
              sizes="(max-width: 900px) calc(100vw - 80px), 560px"
            />
          </div>
        </div>
      </div>
      <div className="feature reveal">
        <div className="ftxt">
          <h3>外接你已经在用的 AI</h3>
          <p>
            言出法随可以整体作为一个 MCP 服务器，由 Claude Code、Codex、Cursor 这类客户端直接驱动。推理和 token
            都算在外部客户端上，可以用它们的订阅套餐。
          </p>
        </div>
        <div className="fart">
          <Term lines={MCP} />
        </div>
      </div>
      <div className="feature flip reveal">
        <div className="ftxt">
          <h3>记得你们共同的家</h3>
          <p>共用的箱子、熔炉、工作台，它都记得位置，跨存档也不会忘。对话太长时会自动压缩，重要的事不会丢。</p>
        </div>
        <div className="fart">
          <div className="mem">
            {MEMORY.map(([what, where]) => (
              <div key={what}>
                {what}
                <span>{where}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Section>
  );
}
