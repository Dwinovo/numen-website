"use client";
import { ArrowRight, CircleAlert, Download, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import { Suspense, useState } from "react";
import type { AuthTab } from "@/components/auth/auth-dialog";
import { LoginForm } from "@/components/auth/LoginForm";
import { PasswordReset } from "@/components/auth/PasswordReset";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { Avatar } from "@/components/site/Avatar";
import styles from "./oauth.module.css";

const gameName = "Numen · Minecraft";
const descriptions = {
  "profile:read": { icon: UserRound, title: "读取基本资料", detail: "获取你的账号 ID、用户名和昵称" },
  "resources:download": { icon: Download, title: "下载社区资源", detail: "下载你在游戏中选择的技能和人设" },
  offline_access: { icon: RefreshCw, title: "保持登录", detail: "下次自动登录，可随时在游戏中退出" },
};

interface Props {
  query: string;
  consent: boolean;
  scopes: (keyof typeof descriptions)[];
  account: { username: string; displayName: string } | null;
}

export function AuthorizationNotice({ invalid = false }: { invalid?: boolean }) {
  return (
    <div className={styles.notice} role="alert">
      <CircleAlert size={32} aria-hidden="true" />
      <h1>{invalid ? "授权请求无效或已过期" : "未能完成授权"}</h1>
      <p>{invalid ? "请关闭此页，回到游戏重新发起登录。" : "请检查网络连接，然后回到游戏重新发起登录。"}</p>
    </div>
  );
}

function AccountForm({ onDone }: { onDone: () => void }) {
  const [tab, setTab] = useState<AuthTab>("login");
  if (tab === "reset") return <PasswordReset onBack={() => setTab("login")} />;
  const login = tab === "login";
  return (
    <div className={styles.body}>
      <header className={styles.heading}>
        <h1>{login ? "登录言出法随" : "注册社区账号"}</h1>
        <p>使用社区账号连接 {gameName}</p>
      </header>
      {login ? (
        <Suspense>
          <LoginForm onDone={onDone} onForgot={() => setTab("reset")} />
        </Suspense>
      ) : (
        <RegisterForm onDone={onDone} />
      )}
      <p className={styles.switchTab}>
        {login ? "还没有账号？" : "已有账号？"}
        <button type="button" onClick={() => setTab(login ? "register" : "login")}>
          {login ? "注册" : "返回登录"}
        </button>
      </p>
    </div>
  );
}

/** 登录和注册仍走站内表单，后续跳转只使用授权服务校验签名后返回的地址。 */
export function GameAuthorization({ query, consent, scopes, account }: Props) {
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
  if (status === "error") return <AuthorizationNotice />;
  if (status === "pending" && !account)
    return (
      <div className={styles.notice} role="status">
        <h1>正在继续游戏授权…</h1>
      </div>
    );
  if (!account) return <AccountForm onDone={() => void resume()} />;
  return (
    <div className={styles.body}>
      <header className={styles.heading}>
        <h1>
          {consent ? "授权" : "连接"} {gameName}
        </h1>
        <p>请确认是你在本机游戏中发起了登录。</p>
      </header>
      <div className={styles.account}>
        <Avatar username={account.username} size={36} />
        <div>
          <strong>{account.displayName}</strong>
          <span>@{account.username}</span>
        </div>
        <span>当前账号</span>
      </div>
      {consent && (
        <section className={styles.permissions}>
          <h2>游戏申请以下权限</h2>
          <ul>
            {scopes.map((scope) => {
              const { icon: Icon, title, detail } = descriptions[scope];
              return (
                <li key={scope}>
                  <span>
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  <div>
                    <strong>{title}</strong>
                    <p>{detail}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <p className={styles.privacy}>
        <ShieldCheck size={16} aria-hidden="true" />
        游戏不会获得你的密码、手机号或邮箱
      </p>
      {status === "pending" ? (
        <p className={styles.pending} role="status">
          {consent ? "正在返回游戏…" : "正在继续游戏授权…"}
        </p>
      ) : (
        <div className={styles.actions}>
          {consent && (
            <button className="btn" type="button" onClick={() => void resume(false)}>
              拒绝
            </button>
          )}
          <button className="btn btn-primary" type="button" onClick={() => void resume(consent ? true : undefined)}>
            {consent ? "授权并返回游戏" : "继续授权"}
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
