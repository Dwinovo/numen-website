"use client";
import { useState } from "react";
import { AuthSwitch } from "./AuthSwitch";
import styles from "./auth.module.css";
import type { AuthTab } from "./auth-dialog";

const descriptions = {
  "profile:read": "读取账号 ID、用户名和昵称",
  "resources:download": "下载你选择的技能和人设",
  offline_access: "保持游戏登录，直到你退出或授权过期",
};

interface Props {
  query: string;
  consent: boolean;
  scopes: (keyof typeof descriptions)[];
  username: string | null;
}

/** 登录和注册仍走站内表单，后续跳转只使用授权服务校验签名后返回的地址。 */
export function GameAuthorization({ query, consent, scopes, username }: Props) {
  const [tab, setTab] = useState<AuthTab>("login");
  const [status, setStatus] = useState<"ready" | "pending" | "error">("ready");
  async function resume(accept?: boolean) {
    if (status === "pending") return;
    setStatus("pending");
    const login = accept === undefined;
    try {
      const response = await fetch(login ? "/api/auth/oauth2/continue" : "/api/auth/oauth2/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ oauth_query: query, ...(login ? { postLogin: true } : { accept }) }),
      });
      if (!response.ok) throw new Error();
      const { url } = await response.json();
      if (typeof url !== "string") throw new Error();
      window.location.replace(url);
    } catch {
      setStatus("error");
    }
  }
  if (status === "error") return <p role="alert">授权未完成。请检查网络，回到游戏重新发起登录。</p>;
  if (status === "pending") return <p role="status">正在继续游戏授权……</p>;
  if (!username)
    return (
      <div className={styles.switchFrame}>
        <h1 className={styles.gameTitle}>登录社区站，继续在 Minecraft 中使用 Numen</h1>
        <AuthSwitch tab={tab} onSwitch={setTab} onDone={() => void resume()} />
      </div>
    );
  return (
    <section className={`panel ${styles.consent}`}>
      <h1>授权 Numen · Minecraft</h1>
      <p>
        当前社区账号为 <strong>@{username}</strong>。请确认登录请求由你在本机游戏中发起。
      </p>
      {consent && (
        <ul>
          {scopes.map((scope) => (
            <li key={scope}>{descriptions[scope]}</li>
          ))}
        </ul>
      )}
      <p>官网不会向游戏提供密码、手机号或邮箱。</p>
      <div>
        {consent && (
          <button className="btn" type="button" onClick={() => void resume(false)}>
            拒绝
          </button>
        )}
        <button className="btn btn-primary" type="button" onClick={() => void resume(consent ? true : undefined)}>
          {consent ? "同意并返回游戏" : "继续授权"}
        </button>
      </div>
    </section>
  );
}
