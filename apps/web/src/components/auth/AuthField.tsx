"use client";
import { Eye, EyeOff, Lock, type LucideIcon } from "lucide-react";
import { type InputHTMLAttributes, type ReactNode, useState } from "react";
import styles from "@/app/(auth)/auth.module.css";

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, "placeholder"> {
  icon: LucideIcon;
  /** 既是占位文字，也是读屏读到的名字（不另外显示标签） */
  label: string;
  /** 有错误时框变红、下面显示这句 */
  error?: string;
  /** 框里右侧的东西：显示密码的眼睛、获取验证码按钮…… */
  trailing?: ReactNode;
}

/** 登录、注册这类表单的输入框：左边图标、占位文字当标签，出错时下面一行红字 */
export function AuthField({ icon: Icon, label, error, trailing, ...input }: Props) {
  return (
    <div className={styles.fieldWrap}>
      {/* 右侧按钮放在 label 外面，否则它的名字（「显示密码」）会混进输入框的名字里 */}
      <div className={`input-box ${styles.input}`} data-invalid={error ? "" : undefined}>
        <label className={styles.inputLabel}>
          <Icon size={18} aria-hidden="true" />
          <span className="vh">{label}</span>
          <input placeholder={label} aria-invalid={!!error} {...input} />
        </label>
        {trailing}
      </div>
      {error && <span className="err">{error}</span>}
    </div>
  );
}

/** 密码框：右边的眼睛切换明文/密文 */
export function PasswordField(props: Omit<Props, "icon" | "trailing" | "type">) {
  const [shown, setShown] = useState(false);
  const Toggle = shown ? EyeOff : Eye;
  return (
    <AuthField
      {...props}
      icon={Lock}
      type={shown ? "text" : "password"}
      trailing={
        <button
          type="button"
          className={styles.inlineIcon}
          aria-label={shown ? "隐藏密码" : "显示密码"}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
        >
          <Toggle size={18} aria-hidden="true" />
        </button>
      }
    />
  );
}
