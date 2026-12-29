import type { CiCaller, CiVerifier } from "@numen/kernel";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";

const ISSUER = "https://token.actions.githubusercontent.com";

export interface GithubActionsOptions {
  /** 调用方取令牌时填的 audience，用本站地址（https://numenai.cn）：发给别的服务的令牌拿来这里不认 */
  audience: string;
  /** 仓库的数字 ID：仓库改名、删了再建同名的都会变，比名字可靠 */
  repositoryId: string;
  /** 只认这几个工作流文件，如 Dwinovo/minecraft-numen/.github/workflows/publish.yml（不带 @ref） */
  workflows: readonly string[];
  /** 验签的公钥，默认从 GitHub 取（会缓存）；测试里换成本地的 */
  keys?: JWTVerifyGetKey;
}

/**
 * GitHub Actions 的 OIDC 令牌：工作流运行时向 GitHub 要一张几分钟有效、GitHub 签名的令牌，写着是哪个仓库的哪个工作流、
 * 怎么触发的、在哪条分支、哪个提交上跑的。这里核对签名、签发方、受众、仓库和工作流，不用在 GitHub 里存任何密钥。
 * 声明的含义见 GitHub 文档「About security hardening with OpenID Connect」
 */
export class GithubActionsVerifier implements CiVerifier {
  private readonly keys: JWTVerifyGetKey;

  constructor(private readonly options: GithubActionsOptions) {
    this.keys = options.keys ?? createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks`));
  }

  async verify(token: string): Promise<CiCaller | null> {
    let claims: Record<string, unknown>;
    try {
      ({ payload: claims } = await jwtVerify(token, this.keys, {
        issuer: ISSUER,
        audience: this.options.audience,
        algorithms: ["RS256"],
      }));
    } catch {
      return null;
    }
    const text = (key: string) => (typeof claims[key] === "string" ? (claims[key] as string) : "");
    // workflow_ref 是「仓库/.github/workflows/文件@ref」：只认这几个工作流文件，ref 另外看
    if (text("repository_id") !== this.options.repositoryId) return null;
    const workflow = text("workflow_ref").split("@")[0] ?? "";
    if (!this.options.workflows.includes(workflow)) return null;
    const ref = text("ref");
    return {
      workflow,
      event: text("event_name"),
      branch: ref.startsWith("refs/heads/") ? ref.slice("refs/heads/".length) : null,
      commit: text("sha"),
      run: `https://github.com/${text("repository")}/actions/runs/${text("run_id")}/attempts/${text("run_attempt")}`,
    };
  }
}

/** 不开放（本地开发）：谁都不认 */
export class NoCiVerifier implements CiVerifier {
  async verify(): Promise<CiCaller | null> {
    return null;
  }
}
