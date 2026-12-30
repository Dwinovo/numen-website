"use client";
import { Suspense, useState } from "react";
import { MarkSquare } from "@/components/site/Brand";
import { DialogClose } from "@/components/site/Dialog";
import styles from "./auth.module.css";
import type { AuthTab } from "./auth-dialog";
import { LoginForm } from "./LoginForm";
import { PasswordReset } from "./PasswordReset";
import { RegisterForm } from "./RegisterForm";

/** 正面左右切换的两张：登录、注册 */
type SideTab = Exclude<AuthTab, "reset">;

/** 两块面板：login 这块在登录时露出（邀请去注册），register 这块在注册时露出（邀请回去登录） */
const PANELS: readonly { tab: SideTab; ask: string; pitch: string; to: SideTab; toLabel: string }[] = [
  { tab: "login", ask: "还没有账号？", pitch: "加入社区，发现、安装和分享各种资源。", to: "register", toLabel: "注册" },
  { tab: "register", ask: "已经有账号了？", pitch: "欢迎回来，登录后继续探索！", to: "login", toLabel: "登录" },
];

interface Props {
  tab: AuthTab;
  onSwitch: (tab: AuthTab) => void;
  /** 注册或登录完成后继续原操作，注册时额外给出新用户名 */
  onDone?: (registeredUsername?: string) => void;
}

/**
 * 登录 / 注册二合一卡片，照 21st.dev 的 Auth Switch 复刻：一个很大的主题色圆从一边扫到另一边，
 * 表单块随后滑到另一半、两张表单交叉淡入淡出，两边面板上的字横着滑出/滑入（窄屏时改成上下）。
 * 找回密码在卡片背面：登录表单里点「忘记密码？」整张卡片翻过去，找回完翻回登录。
 * 站内弹窗和独立页面用的都是它。
 */
export function AuthSwitch({ tab, onSwitch, onDone }: Props) {
  const flipped = tab === "reset";
  // 翻到背面时，正面停在登录（翻回来看到的是登录）
  const side: SideTab = flipped ? "login" : tab;
  // 每次翻到背面都重新开始（换一个 key）；翻回去的过程中背面内容保留，不会转到一半变空
  const [round, setRound] = useState(0);
  const [wasFlipped, setWasFlipped] = useState(flipped);
  if (flipped !== wasFlipped) {
    setWasFlipped(flipped);
    if (flipped) setRound((r) => r + 1);
  }
  return (
    <div className={styles.flip} data-face={flipped ? "back" : "front"}>
      <div className={styles.flipInner}>
        <div className={styles.switch} data-tab={side} aria-hidden={flipped} inert={flipped}>
          <DialogClose className={styles.faceClose} />
          <div className={styles.stage}>
            <div className={styles.forms}>
              <section
                className={styles.form2}
                data-form="login"
                aria-hidden={side !== "login"}
                inert={side !== "login"}
              >
                <h2 className={styles.formTitle}>登录</h2>
                {/* LoginForm 读地址里的 next 参数，要包在 Suspense 里，页面其余部分才能静态生成 */}
                <Suspense>
                  <LoginForm onDone={onDone} onForgot={() => onSwitch("reset")} />
                </Suspense>
              </section>
              <section
                className={styles.form2}
                data-form="register"
                aria-hidden={side !== "register"}
                inert={side !== "register"}
              >
                <h2 className={styles.formTitle}>注册</h2>
                <RegisterForm onDone={onDone} />
              </section>
            </div>

            <div className={styles.panels}>
              {PANELS.map((p) => (
                <div className={styles.panel} data-panel={p.tab} key={p.tab} inert={side !== p.tab}>
                  <div className={styles.panelContent}>
                    <MarkSquare className={styles.panelMark} />
                    <h3>{p.ask}</h3>
                    <p>
                      {/* 按逗号分成短语、短语里不断行，免得最后一两个字单独掉到下一行 */}
                      {p.pitch.split(/(?<=，)/).map((phrase) => (
                        <span className={styles.nowrap} key={phrase}>
                          {phrase}
                        </span>
                      ))}
                    </p>
                    <button type="button" className={styles.panelButton} onClick={() => onSwitch(p.to)}>
                      {p.toLabel}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <section className={styles.back} aria-hidden={!flipped} inert={!flipped}>
          <DialogClose className={styles.faceClose} />
          <PasswordReset key={round} onBack={() => onSwitch("login")} />
        </section>
      </div>
    </div>
  );
}
