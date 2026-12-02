"use client";
import type { ContactChannel } from "@numen/identity";
import { ArrowLeft, ChevronRight, Mail, Smartphone } from "lucide-react";
import { LayoutGroup, motion } from "motion/react";
import { useState } from "react";
import styles from "@/app/(auth)/auth.module.css";
import { MarkArt, MarkEye } from "@/components/site/Brand";
import { postJson } from "@/lib/api";
import { CodeFields, isCodeError } from "./CodeFields";
import { NewPasswordFields, newPasswordReady } from "./NewPasswordFields";
import { useSubmit } from "./useSubmit";

/** 找回密码的方式：验证码发到账号绑定的哪种联系方式；图标、名字、说明、选了之后的标题 */
const METHODS: readonly { channel: ContactChannel; icon: typeof Mail; label: string; hint: string; title: string }[] = [
  {
    channel: "phone",
    icon: Smartphone,
    label: "使用手机号",
    hint: "通过账号绑定的手机号重置密码",
    title: "使用手机号重置密码",
  },
  { channel: "email", icon: Mail, label: "使用邮箱", hint: "通过账号绑定的邮箱重置密码", title: "使用邮箱重置密码" },
];

/** 背面：先选方式，再填这种方式的表单，最后是「已重设」 */
type Step = { kind: "choose" } | { kind: "form"; channel: ContactChannel } | { kind: "done" };

/** 背面左下角那个探头的方块：眼睛往右上挪，偷偷看着中间的表单 */
const lookRight = () => (
  <g transform="translate(0.95 -0.35)">
    <MarkEye />
  </g>
);

/** 选了方式之后，选项里的图标放大、移到标题上方（Motion 的共享元素动画，layoutId 相同的两处之间过渡） */
const ICON_MOVE = { type: "spring", visualDuration: 0.45, bounce: 0.18 } as const;
const iconLayoutId = (channel: ContactChannel) => `reset-method-${channel}`;

interface Props {
  /** 回到登录（卡片翻回正面） */
  onBack: () => void;
}

/**
 * 找回密码（登录卡片的背面）：先选方式（验证码发到手机号还是邮箱），再填「联系方式 + 验证码 + 新密码」，一步完成。
 * 每种方式的表单都一样，只是联系方式不同（identity 的 resetPassword 用例）。
 * 重设后所有设备上的登录都会退出，要用新密码重新登录。
 */
export function PasswordReset({ onBack }: Props) {
  const [step, setStep] = useState<Step>({ kind: "choose" });
  const method = step.kind === "form" ? METHODS.find((m) => m.channel === step.channel) : undefined;
  const title = method?.title ?? (step.kind === "done" ? "密码已重设" : "找回密码");

  return (
    <div className={styles.reset}>
      {/* 装饰：品牌方块往右歪过来，从卡片左下角探出半个脑袋，看着中间的表单 */}
      <svg className={styles.resetArt} viewBox="0 0 100 100" aria-hidden="true">
        <MarkArt idPrefix="reset-peek" tilt={26} eye={lookRight} />
      </svg>
      {/* 右下角和它对称：Minecraft 的指南针（取自 Minecraft Wiki 的物品图标，Mojang 的素材），指针朝左上指着表单 */}
      {/* biome-ignore lint/performance/noImgElement: 32×32 的像素图标，按整数倍放大、不要插值，用不着 next/image */}
      <img className={styles.resetCompass} src="/images/minecraft/compass.png" alt="" width={32} height={32} />
      {/* 选了方式之后，左上角回到「选方式」；其余时候回到登录 */}
      <button type="button" className={styles.resetBack} onClick={method ? () => setStep({ kind: "choose" }) : onBack}>
        <ArrowLeft size={16} aria-hidden="true" />
        {method ? "换一种方式" : "返回登录"}
      </button>
      <LayoutGroup id="password-reset">
        <div className={styles.resetBody}>
          <header className={styles.resetHead}>
            {method && (
              <motion.span
                layoutId={iconLayoutId(method.channel)}
                transition={ICON_MOVE}
                className={styles.resetHeadIcon}
              >
                <method.icon size={28} aria-hidden="true" />
              </motion.span>
            )}
            <motion.h2
              key={title}
              className={styles.formTitle}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
            >
              {title}
            </motion.h2>
          </header>
          {step.kind === "choose" && (
            <div className={styles.methods}>
              {METHODS.map(({ channel, icon: Icon, label, hint }) => (
                <button
                  key={channel}
                  type="button"
                  className={styles.method}
                  onClick={() => setStep({ kind: "form", channel })}
                >
                  <motion.span layoutId={iconLayoutId(channel)} transition={ICON_MOVE} className={styles.methodIcon}>
                    <Icon size={20} aria-hidden="true" />
                  </motion.span>
                  <span className={styles.methodText}>
                    <b>{label}</b>
                    <small>{hint}</small>
                  </span>
                  <ChevronRight size={18} aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
          {step.kind !== "choose" && (
            // 选了方式之后：图标飞到标题上的同时，表单从下面淡入
            <motion.div
              key={step.kind === "form" ? step.channel : step.kind}
              className={styles.resetStep}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.12 }}
            >
              {step.kind === "form" ? (
                <CodeReset channel={step.channel} onDone={() => setStep({ kind: "done" })} />
              ) : (
                <>
                  <p className={styles.notice} role="status">
                    所有设备上的登录都已退出，请用新密码登录。
                  </p>
                  <button type="button" className={`btn btn-primary ${styles.submit}`} onClick={onBack}>
                    去登录
                  </button>
                </>
              )}
            </motion.div>
          )}
        </div>
      </LayoutGroup>
    </div>
  );
}

/** 联系方式 + 验证码 + 新密码：验证码发到这种联系方式（purpose: reset_password），核对后写入新密码 */
function CodeReset({ channel, onDone }: { channel: ContactChannel; onDone: () => void }) {
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const { pending, error, submit } = useSubmit(
    () =>
      postJson("/api/identity/password-reset", {
        channel,
        target: target.trim(),
        code: code.trim(),
        newPassword: password,
      }),
    onDone,
  );
  const ready = target.trim() !== "" && code.trim() !== "" && newPasswordReady(password, confirm);

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <CodeFields
        channel={channel}
        purpose="reset_password"
        target={target}
        onTarget={setTarget}
        code={code}
        onCode={setCode}
        error={error}
      />
      <NewPasswordFields password={password} onPassword={setPassword} confirm={confirm} onConfirm={setConfirm} />
      {error && !isCodeError(channel, error) && (
        <p className={styles.formError} role="alert">
          {error.message}
        </p>
      )}
      <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={pending || !ready}>
        {pending ? "提交中…" : "重设密码"}
      </button>
    </form>
  );
}
