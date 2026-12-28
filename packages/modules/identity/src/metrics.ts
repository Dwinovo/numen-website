import { defineMetrics } from "@numen/kernel";
import type { IdentityEvents } from "./events";

/** identity 的统计指标（kernel 的 defineMetrics），数据看板显示 */
export const identityMetrics = defineMetrics<IdentityEvents>()({
  registrations: {
    key: "identity.registrations",
    label: "新注册",
    description: "完成注册的账号数",
    event: "identity.user_registered",
  },
  signIns: {
    key: "identity.sign_ins",
    label: "登录人数",
    description: "当天登录过的人数，同一个人一天只算一次（保持登录状态访问不算登录）",
    event: "identity.signed_in",
    unique: (e) => e.payload.userId,
  },
  bans: {
    key: "identity.bans",
    label: "封禁",
    description: "被封禁的账号数",
    event: "identity.user_banned",
  },
});
