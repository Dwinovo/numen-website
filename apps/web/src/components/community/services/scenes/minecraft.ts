import {
  ACCENT,
  circle,
  easeInOut,
  easeOut,
  type Frame,
  guide,
  INK,
  type Label,
  lerp,
  progress,
  roundRect,
  type Scene,
  type Shape,
  solid,
  stroke,
  text,
} from "./draw";

export interface MinecraftSceneText {
  plugin: string;
  mod: string;
  /** NPC 头顶的对话（逐字出现） */
  npcLine: string;
  assistant: string;
}

export interface MinecraftSceneData {
  /** 结尾滚动到的累计下载数 */
  downloads: number;
  /** 下载数下面的渠道名，如「CurseForge · Modrinth」 */
  channels: string;
}

const VERSIONS = ["1.20.1", "1.21.1", "Fabric", "NeoForge"] as const;

/** Minecraft：插件插进服务器，模组跑在客户端，NPC 开口说话，配置、适配、发布 */
export function minecraftScene(copy: MinecraftSceneText, data: MinecraftSceneData): Scene {
  return (t): Frame => {
    const shapes: Shape[] = [];
    const labels: Label[] = [];

    // 服务器机柜，插件一块块插进去
    shapes.push(stroke(roundRect(80, 100, 200, 250, 14), easeInOut(progress(t, 0.1, 0.8))));
    for (let i = 0; i < 3; i++) {
      const y = 124 + i * 72;
      shapes.push(
        guide(roundRect(100, y, 160, 52, 8), easeInOut(progress(t, 0.4 + i * 0.15, 0.9 + i * 0.15)), {
          strokeOpacity: 0.4,
        }),
      );
      shapes.push(solid(circle(120, y + 26, 6), i === 2 ? ACCENT : INK, 0.4 * progress(t, 0.8, 1)));
      const start = 0.9 + i * 0.3;
      const slide = easeOut(progress(t, start, start + 0.6));
      if (t > start)
        shapes.push(
          solid(
            roundRect(lerp(330, 196, slide), y + 14, 44, 24, 5),
            i === 1 ? ACCENT : INK,
            0.85 * progress(t, start, start + 0.2),
          ),
        );
    }
    labels.push(text(180, 384, copy.plugin, progress(t, 0.6, 1), { anchor: "middle", size: 17 }));

    // 客户端窗口里的方块
    shapes.push(stroke(roundRect(380, 100, 360, 250, 14), easeInOut(progress(t, 2, 2.8))));
    shapes.push(guide("M380 138H740", progress(t, 2.6, 2.9)));
    const cx = 560;
    const cy = 250;
    const s = 56;
    const cube = easeInOut(progress(t, 2.8, 3.6));
    const top = `M${cx} ${cy - s}L${cx + s} ${cy - s / 2}L${cx} ${cy}L${cx - s} ${cy - s / 2}Z`;
    shapes.push(solid(top, ACCENT, 0.18 * progress(t, 3.4, 3.8)));
    shapes.push(stroke(top, cube));
    shapes.push(stroke(`M${cx - s} ${cy - s / 2}V${cy + s / 2}L${cx} ${cy + s}V${cy}`, cube));
    shapes.push(stroke(`M${cx + s} ${cy - s / 2}V${cy + s / 2}L${cx} ${cy + s}`, cube));
    labels.push(text(560, 384, copy.mod, progress(t, 2.6, 3), { anchor: "middle", size: 17 }));

    // NPC 开口
    shapes.push(solid(circle(880, 236, 12), INK, progress(t, 3.8, 4.1)));
    shapes.push(stroke("M860 290Q880 258 900 290", progress(t, 3.9, 4.3)));
    shapes.push(stroke(roundRect(820, 118, 200, 60, 14), easeInOut(progress(t, 4.2, 4.7)), { width: 2 }));
    shapes.push(stroke("M868 178L880 196L892 178", progress(t, 4.5, 4.7), { width: 2 }));
    labels.push(
      text(844, 156, copy.npcLine.slice(0, Math.floor(progress(t, 4.6, 5.4) * copy.npcLine.length)), 1, {
        size: 19,
        fillOpacity: 0.85,
      }),
    );
    const ping = progress(t, 5, 5.6);
    if (ping > 0 && ping < 1)
      shapes.push(
        stroke(circle(880, 252, 30 + 26 * easeOut(ping)), 1, { stroke: ACCENT, width: 2, strokeOpacity: 1 - ping }),
      );
    labels.push(text(880, 334, copy.assistant, progress(t, 4.2, 4.6), { anchor: "middle", size: 17 }));

    // 配置文件
    shapes.push(stroke("M1080 100H1180L1204 124V300H1080Z", easeInOut(progress(t, 5.6, 6.3))));
    for (let i = 0; i < 5; i++) {
      const y = 146 + i * 28;
      shapes.push(
        stroke(`M1098 ${y}H1130`, progress(t, 6 + i * 0.15, 6.3 + i * 0.15), { width: 2, strokeOpacity: 0.5 }),
      );
      shapes.push(
        stroke(`M1140 ${y}H${1152 + ((i * 37) % 40)}`, progress(t, 6.1 + i * 0.15, 6.4 + i * 0.15), {
          width: 2,
          strokeOpacity: 0.6,
          stroke: i === 2 ? ACCENT : INK,
        }),
      );
    }
    labels.push(text(1142, 334, "server.properties", progress(t, 6.2, 6.6), { anchor: "middle", size: 15 }));

    // 多版本适配
    VERSIONS.forEach((version, i) => {
      const x = 380 + i * 150;
      const p = progress(t, 7.2 + i * 0.25, 7.6 + i * 0.25);
      shapes.push(stroke(roundRect(x, 410, 130, 44, 22), easeInOut(p), { width: 2, stroke: i === 3 ? ACCENT : INK }));
      labels.push(text(x + 65, 438, version, p, { anchor: "middle", size: 17, fillOpacity: 0.8 }));
    });

    // 发布：下载数滚上去
    shapes.push(stroke("M1080 384H1210", easeInOut(progress(t, 8.8, 9.2)), { width: 2, strokeOpacity: 0.4 }));
    const shown = Math.round(data.downloads * easeOut(progress(t, 9, 10.8)));
    labels.push(
      text(1145, 432, `↓ ${shown.toLocaleString("en-US")}`, progress(t, 9, 9.3), {
        anchor: "middle",
        size: 22,
        fillOpacity: 0.9,
      }),
    );
    labels.push(text(1145, 466, data.channels, progress(t, 9.2, 9.5), { anchor: "middle", size: 14 }));

    return { shapes, labels };
  };
}
