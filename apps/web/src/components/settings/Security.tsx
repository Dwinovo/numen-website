"use client";
import { KeyRound, Laptop, Mail, Smartphone } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ExpandRow } from "@/components/account/ExpandRow";
import { Card, Row } from "@/components/account/ui";
import { formatRelative } from "@/components/catalog/format";
import { authClient } from "@/lib/auth-client";
import { describeDevice } from "@/lib/device";
import { PasswordForm, PhoneForm } from "./SettingsForms";

/** 「已验证 / 未验证」的小标签 */
function VerifiedTag({ verified }: { verified: boolean }) {
  return (
    <span className="tag" data-tone={verified ? "accent" : "warning"}>
      {verified ? "已验证" : "未验证"}
    </span>
  );
}

/** 没验证的邮箱：重发验证邮件（Better Auth 自带的接口，链接点开后回到这一页） */
function VerifyEmail({ email }: { email: string }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  if (state === "sent") return <span className="hint">已发送，去邮箱点链接</span>;
  return (
    <button
      type="button"
      className="btn btn-sm"
      disabled={state === "sending"}
      onClick={async () => {
        setState("sending");
        const { error } = await authClient.sendVerificationEmail({ email, callbackURL: "/settings/security" });
        setState(error ? "failed" : "sent");
      }}
    >
      {state === "failed" ? "发送失败，重试" : "发送验证邮件"}
    </button>
  );
}

/** 登录方式：邮箱、手机号、密码，一行一项；手机号和密码点按钮才展开表单 */
export function LoginMethods({
  email,
  emailVerified,
  phone,
}: {
  email: string;
  emailVerified: boolean;
  phone: string | null;
}) {
  return (
    <Card title="登录方式" flush>
      <Row
        icon={Mail}
        title="邮箱"
        tag={<VerifiedTag verified={emailVerified} />}
        description={email}
        action={emailVerified ? undefined : <VerifyEmail email={email} />}
      />
      <ExpandRow
        icon={Smartphone}
        title="手机号"
        tag={phone && <VerifiedTag verified />}
        description={phone ?? "未绑定"}
        label={phone ? "换绑" : "绑定"}
      >
        {(done) => <PhoneForm onDone={done} />}
      </ExpandRow>
      <ExpandRow icon={KeyRound} title="密码" label="修改">
        {(done) => <PasswordForm onDone={done} />}
      </ExpandRow>
    </Card>
  );
}

interface SessionRow {
  token: string;
  userAgent?: string | null | undefined;
  updatedAt: Date | string;
}

/**
 * 登录设备：这个账号现在在哪些设备上登录着（Better Auth 的会话列表），可以让某一台或其他所有设备退出。
 * 当前这台排第一个，不能在这里退出（用页头菜单里的「退出登录」）。
 */
export function Sessions() {
  const current = authClient.useSession().data?.session.token;
  const [sessions, setSessions] = useState<SessionRow[] | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await authClient.listSessions();
    setFailed(!!error);
    if (data) setSessions(data);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const now = new Date();
  const sorted = [...(sessions ?? [])].sort(
    (a, b) =>
      Number(b.token === current) - Number(a.token === current) ||
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );
  const others = sorted.filter((s) => s.token !== current);
  const revoke = async (token?: string) => {
    if (token) await authClient.revokeSession({ token });
    else await authClient.revokeOtherSessions();
    await load();
  };

  return (
    <Card
      title="登录设备"
      flush
      action={
        others.length > 0 && (
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => void revoke()}>
            退出其他设备
          </button>
        )
      }
    >
      {failed && <Row icon={Laptop} title="没能取到登录设备" description="刷新页面再试一次" />}
      {sorted.map((s) => {
        const device = describeDevice(s.userAgent);
        const here = s.token === current;
        return (
          <Row
            key={s.token}
            icon={device.mobile ? Smartphone : Laptop}
            title={device.name}
            tag={
              here && (
                <span className="tag" data-tone="accent">
                  当前设备
                </span>
              )
            }
            description={here ? "正在使用" : `最近活跃：${formatRelative(new Date(s.updatedAt), now)}`}
            action={
              !here && (
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => void revoke(s.token)}>
                  退出
                </button>
              )
            }
          />
        );
      })}
    </Card>
  );
}
