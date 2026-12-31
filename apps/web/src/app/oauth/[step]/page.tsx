import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { container } from "@/server/container";
import { AuthorizationNotice, GameAuthorization } from "../GameAuthorization";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ step: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { step } = await params;
  if (step !== "login" && step !== "consent") notFound();
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    // 授权服务会重复传递签名覆盖的参数名，必须保留每一项及其次序。
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) query.append(key, item);
  }
  const { identity } = container();
  const signed = query.toString();
  const scopes = await identity.game.authorization(signed);
  if (!scopes) return <AuthorizationNotice invalid />;
  const viewer = await identity.accounts.viewer(await headers());
  return (
    <GameAuthorization
      query={signed}
      consent={step === "consent" && !!viewer}
      scopes={scopes}
      account={viewer && { username: viewer.username, displayName: viewer.displayName }}
    />
  );
}
