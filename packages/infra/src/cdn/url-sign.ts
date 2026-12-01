import { createHash, randomBytes } from "node:crypto";

/** 给 CDN 地址加签名，返回带签名的完整地址 */
export type UrlSigner = (url: string) => string;

/**
 * EdgeOne / 腾讯云 CDN 的鉴权方式 A：`?sign=时间戳-随机串-uid-md5(路径-时间戳-随机串-uid-密钥)`。
 * 有效期由 EdgeOne 规则里的「有效时长」决定（从这里写入的时间戳起算），过期返回 403。
 */
export function edgeOneTypeASigner(
  secretKey: string,
  options: { now?: () => Date; rand?: () => string } = {},
): UrlSigner {
  const now = options.now ?? (() => new Date());
  const rand = options.rand ?? (() => randomBytes(8).toString("hex"));
  return (url) => {
    const u = new URL(url);
    const timestamp = Math.floor(now().getTime() / 1000);
    const r = rand();
    const uid = "0";
    const hash = createHash("md5").update(`${u.pathname}-${timestamp}-${r}-${uid}-${secretKey}`).digest("hex");
    u.searchParams.set("sign", `${timestamp}-${r}-${uid}-${hash}`);
    return u.toString();
  };
}
