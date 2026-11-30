/**
 * 发起请求的客户端：访客的 IP、源端口和浏览器标识。合规要求操作日志记下这些。
 * 只有请求经过我们自己的代理（EdgeOne → Caddy）时才可信：EdgeOne 回源时用访客的真实值覆盖这些请求头，
 * Caddy 只放行 EdgeOne 回源的请求。
 */
export interface ClientInfo {
  readonly ip: string | null;
  readonly port: number | null;
  readonly userAgent: string | null;
}

/** 从哪些请求头读客户端信息，由部署环境决定 */
export interface ClientHeaderNames {
  readonly ip: string;
  /** 不配就不记端口（本地开发没有代理） */
  readonly port?: string | undefined;
}

const MAX_USER_AGENT_LENGTH = 512;

export function clientFromHeaders(headers: Headers, names: ClientHeaderNames): ClientInfo {
  // X-Forwarded-For 这类头可能有多个地址，第一个是访客
  const ip = headers.get(names.ip)?.split(",")[0]?.trim() || null;
  const rawPort = names.port ? headers.get(names.port)?.trim() : undefined;
  const port = rawPort && /^\d{1,5}$/.test(rawPort) && Number(rawPort) <= 65535 ? Number(rawPort) : null;
  const userAgent = headers.get("user-agent")?.trim().slice(0, MAX_USER_AGENT_LENGTH) || null;
  return { ip, port, userAgent };
}
