import { oauthProvider, verifyOAuthQueryParams } from "@better-auth/oauth-provider";
import type { Db } from "@numen/db-kit";
import { AppError, isId, newId } from "@numen/kernel";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { jwt } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { createLocalJWKSet, errors, type JSONWebKeySet, jwtVerify } from "jose";
import { oauthClient, oauthClientResource, oauthConsent, oauthRefreshToken, oauthResource, profile } from "./db/schema";

const clientId = "numen-minecraft";
const scopes = ["profile:read", "resources:download", "offline_access"] as const;
const grants = ["authorization_code", "refresh_token"] as const;
const issuer = (siteUrl: string) => new URL("/api/auth", siteUrl).href;
const audience = (siteUrl: string) => new URL("/api/v1", siteUrl).href;

/** 公开客户端不分发密钥。注册项和唯一受众在迁移完成后写入，不在请求期间动态注册。 */
async function registerGameClient(db: Db, siteUrl: string) {
  const identifier = audience(siteUrl);
  const client = {
    name: "Numen · Minecraft",
    applicationType: "native",
    tokenEndpointAuthMethod: "none",
    redirectUris: ["http://127.0.0.1/callback"],
    requirePKCE: true,
    grantTypes: [...grants],
    responseTypes: ["code"],
    scopes: [...scopes],
  };
  await db.transaction(async (tx) => {
    await tx
      .insert(oauthClient)
      .values({ id: newId(), clientId, ...client })
      .onConflictDoUpdate({ target: oauthClient.clientId, set: client });
    await tx.insert(oauthResource).values({ id: newId(), identifier, name: "Numen API v1" }).onConflictDoNothing();
    await tx
      .insert(oauthClientResource)
      .values({ id: newId(), clientId, resourceId: identifier })
      .onConflictDoNothing();
  });
}

export function gameOAuth(siteUrl: string) {
  const provider = oauthProvider({
    loginPage: "/oauth/login",
    consentPage: "/oauth/consent",
    scopes: [...scopes],
    grantTypes: [...grants],
    enforcePerClientResources: true,
    identifierValidator: (value) => value === audience(siteUrl),
    validateRedirectUri: (uri, _, matches) => matches && /^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/callback$/.test(uri),
    accessTokenExpiresIn: 900,
    refreshTokenExpiresIn: 30 * 86400,
    clientPrivileges: () => false,
    resourcePrivileges: () => false,
  });
  const exposed = new Set([
    "/oauth2/authorize",
    "/oauth2/continue",
    "/oauth2/consent",
    "/oauth2/token",
    "/oauth2/revoke",
  ]);
  return {
    plugins: [jwt({ disableSettingJwtHeader: true, jwt: { issuer: issuer(siteUrl) } }), provider] as const,
    // 不开放通用会话换 JWT、动态注册、管理或其他 OAuth 端点。
    disabledPaths: [
      "/token",
      ...Object.values(provider.endpoints)
        .map((e) => e.path)
        .filter((path) => !exposed.has(path)),
    ],
    before: createAuthMiddleware(async (ctx) => {
      const params = ctx.path === "/oauth2/authorize" ? ctx.query : ctx.path === "/oauth2/token" ? ctx.body : null;
      if (!params) return;
      if (
        params.client_id !== clientId ||
        params.resource !== audience(siteUrl) ||
        (ctx.path === "/oauth2/authorize" &&
          (typeof params.state !== "string" ||
            params.state.length < 22 ||
            typeof params.scope !== "string" ||
            !params.scope.split(" ").includes("offline_access") ||
            params.code_challenge_method !== "S256" ||
            !/^[A-Za-z0-9_-]{43}$/.test(params.code_challenge ?? "")))
      ) {
        throw new APIError("BAD_REQUEST", {
          error: "invalid_request",
          error_description: "Invalid game authorization request",
        });
      }
    }),
  };
}

export async function revokeGameGrants(db: Db, userId: string) {
  await db.delete(oauthRefreshToken).where(eq(oauthRefreshToken.userId, userId));
  await db.delete(oauthConsent).where(eq(oauthConsent.userId, userId));
}

const invalidToken = () => new AppError("unauthorized", "identity.invalid_token", "登录已过期，请重新授权");

/** 直接读取本实例的 JWKS，不依赖公网回环。此凭据不能用作网站会话。 */
export function createGameAccess(db: Db, getKeys: () => Promise<JSONWebKeySet>, siteUrl: string, secret: string) {
  return {
    register: () => registerGameClient(db, siteUrl),
    async authorization(query: string) {
      if (!(await verifyOAuthQueryParams(query, secret))) return null;
      const params = new URLSearchParams(query);
      if (params.get("client_id") !== clientId || params.get("resource") !== audience(siteUrl)) return null;
      return scopes.filter((scope) => params.get("scope")?.split(" ").includes(scope));
    },
    async verify(authorization: string, scope: Exclude<(typeof scopes)[number], "offline_access">) {
      const token = /^Bearer (\S+)$/i.exec(authorization)?.[1];
      if (!token) throw invalidToken();
      const keys = createLocalJWKSet(await getKeys());
      const { payload } = await jwtVerify(token, keys, {
        typ: "at+jwt",
        issuer: issuer(siteUrl),
        audience: audience(siteUrl),
        requiredClaims: ["exp", "sub", "scope", "client_id"],
      }).catch((error) => {
        if (error instanceof errors.JOSEError) throw invalidToken();
        throw error;
      });
      if (
        payload.client_id !== clientId ||
        !payload.sub ||
        !isId(payload.sub) ||
        typeof payload.scope !== "string" ||
        payload.cnf
      )
        throw invalidToken();
      if (!payload.scope.split(" ").includes(scope))
        throw new AppError("forbidden", "identity.insufficient_scope", "授权范围不足");
      const [account] = await db
        .select({
          userId: profile.userId,
          username: profile.username,
          displayName: profile.displayName,
          bannedAt: profile.bannedAt,
          kind: profile.kind,
        })
        .from(profile)
        .where(eq(profile.userId, payload.sub));
      if (!account || account.bannedAt || account.kind !== "person")
        throw new AppError("forbidden", "identity.account_restricted", "账号不可用");
      return { userId: account.userId, username: account.username, displayName: account.displayName };
    },
  };
}
