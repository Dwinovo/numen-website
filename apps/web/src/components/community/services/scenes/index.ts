/**
 * 四段服务动画的入口。岛的 props 必须可序列化，所以页面只传「场景规格」（id + 文字 + 数据），
 * 到浏览器里再由 createScene 生成 t → Frame 的函数。
 */
import { type AgentSceneText, agentScene } from "./agent";
import { progress, type Scene } from "./draw";
import { type FdeSceneText, fdeScene } from "./fde";
import { type FullstackSceneText, fullstackScene } from "./fullstack";
import { type MinecraftSceneData, type MinecraftSceneText, minecraftScene } from "./minecraft";

export type { Frame, Label, Scene, Shape } from "./draw";

/** 一轮动画的秒数，播完从头再来 */
export const LOOP_SECONDS = 12;
/** 静止时停在这一帧：内容都画完了，结尾的循环效果还没开始淡出 */
export const RESTING_TIME = 10.2;

/** 整幅画的透明度：每轮开头淡入、结尾淡出，循环衔接不突兀 */
export function loopOpacity(t: number): number {
  return progress(t, 0, 0.25) * (1 - progress(t, LOOP_SECONDS - 0.7, LOOP_SECONDS));
}

export type SceneSpec =
  | { id: "fde"; text: FdeSceneText }
  | { id: "agent"; text: AgentSceneText }
  | { id: "minecraft"; text: MinecraftSceneText; data: MinecraftSceneData }
  | { id: "fullstack"; text: FullstackSceneText };

export function createScene(spec: SceneSpec): Scene {
  switch (spec.id) {
    case "fde":
      return fdeScene(spec.text);
    case "agent":
      return agentScene(spec.text);
    case "minecraft":
      return minecraftScene(spec.text, spec.data);
    case "fullstack":
      return fullstackScene(spec.text);
  }
}
