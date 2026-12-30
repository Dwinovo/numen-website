import { createHash, randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { newId, systemClock } from "@numen/kernel";
import { MemoryTtlStore } from "@numen/kernel/testing";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { expect, it } from "vitest";
import { z } from "zod";
import { createAuth } from "./auth";
import { profile, user } from "./db/schema";
import { createGameAccess, revokeGameGrants } from "./game";
import { identityMigrations } from "./migrations";

it("原生客户端经网页登录、同意、PKCE 换码、刷新与撤销；游戏凭据和网页会话隔离", async () => {
  const client = new PGlite();
  const db = drizzle({ client });
  await migrate(db, { migrationsFolder: identityMigrations.folder });
  const siteUrl = "https://numen.example";
  const secret = randomBytes(32).toString("hex");
  const auth = createAuth({
    db,
    siteUrl,
    store: new MemoryTtlStore(systemClock),
    secret,
    clientHeaders: { ip: "x-real-ip" },
    secureCookies: true,
    sendEmailVerificationLink: async () => {},
  });
  const game = createGameAccess(db, () => auth.api.getJwks(), siteUrl, secret);
  await game.register();
  await game.register();
  const id = newId();
  const api = (path: string, init?: RequestInit) => auth.handler(new Request(`${siteUrl}/api/auth/${path}`, init));
  const oauth = (path: string, init?: RequestInit) => api(`oauth2/${path}`, init);
  const redirect_uri = "http://127.0.0.1:49152/callback";
  const client_id = "numen-minecraft",
    resource = `${siteUrl}/api/v1`;
  const code_verifier = randomBytes(32).toString("base64url");
  const state = randomBytes(24).toString("hex");
  const params = {
    client_id,
    resource,
    redirect_uri,
    state,
    response_type: "code",
    scope: "profile:read resources:download offline_access",
    code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(code_verifier).digest("base64url"),
  };
  const authorize = (p: Record<string, string>, cookie = "") =>
    oauth(`authorize?${new URLSearchParams(p)}`, { headers: { cookie, accept: "text/html" } });
  const location = async (res: Response) => {
    const url = res.headers.get("location");
    if (!url) throw new Error(`${res.status} ${await res.text()}`);
    return new URL(url, siteUrl);
  };
  const login = await location(await authorize(params));
  expect(login.pathname).toBe("/oauth/login");
  expect(await game.authorization(login.searchParams.toString())).toEqual(params.scope.split(" "));
  expect(await game.authorization(login.searchParams.toString().replace("49152", "49153"))).toBeNull();
  await db.insert(user).values({ id, name: "玩家", email: "player@example.org" });
  await db.insert(profile).values({
    userId: id,
    username: "player",
    displayName: "玩家",
    phone: "+8613800000000",
    phoneVerifiedAt: new Date(),
  });
  const session = await auth.api.issueSession({ body: { userId: id }, returnHeaders: true });
  const cookie = session.headers
    .getSetCookie()
    .map((v) => v.split(";")[0])
    .join("; ");
  const act = async (path: string, url: URL, body: Record<string, boolean>) => {
    const res = await oauth(path, {
      method: "POST",
      headers: { cookie, origin: siteUrl, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ ...body, oauth_query: url.searchParams.toString() }),
    });
    const result = z.object({ url: z.string() }).parse(await res.json());
    expect(result).toHaveProperty("url");
    return new URL(result.url, siteUrl);
  };
  const consent = await act("continue", login, { postLogin: true });
  expect(consent.pathname).toBe("/oauth/consent");
  const declined = await act("consent", consent, { accept: false });
  expect(declined.searchParams.get("error")).toBe("access_denied");
  expect(declined.searchParams.get("state")).toBe(state);
  const callback = await act("consent", consent, { accept: true });
  expect(callback.origin + callback.pathname).toBe(redirect_uri);
  expect(callback.searchParams.get("state")).toBe(state);
  expect(callback.searchParams.get("iss")).toBe(`${siteUrl}/api/auth`);
  const form = (path: string, data: Record<string, string>) =>
    oauth(path, { method: "POST", body: new URLSearchParams({ client_id, ...data }) });
  const token = async (data: Record<string, string>) => (await form("token", { resource, ...data })).json();
  const exchange = {
    grant_type: "authorization_code",
    code: callback.searchParams.get("code")!,
    code_verifier,
    redirect_uri,
  };
  const tokens = z.object({
    access_token: z.string(),
    refresh_token: z.string(),
    expires_in: z.number(),
    token_type: z.string().regex(/^[Bb]earer$/),
  });
  const first = tokens.parse(await token(exchange));
  expect(first).toMatchObject({ access_token: expect.any(String), refresh_token: expect.any(String), expires_in: 900 });
  const bearer = `Bearer ${first.access_token}`;
  expect(await game.verify(bearer, "profile:read")).toEqual({ userId: id, username: "player", displayName: "玩家" });
  expect(await auth.api.getSession({ headers: new Headers({ authorization: bearer }) })).toBeNull();
  await expect(game.verify(`Bearer ${first.refresh_token}`, "profile:read")).rejects.toMatchObject({
    code: "identity.invalid_token",
  });
  const refresh = (refresh_token: string) => token({ grant_type: "refresh_token", refresh_token });
  const second = tokens.parse(await refresh(first.refresh_token));
  expect(second.refresh_token).toEqual(expect.any(String));
  expect(second.refresh_token).not.toBe(first.refresh_token);
  expect((await form("revoke", { token: second.refresh_token, token_type_hint: "refresh_token" })).status).toBe(200);
  expect(await refresh(second.refresh_token)).toMatchObject({ error: "invalid_grant" });
  expect(await token(exchange)).toMatchObject({ error: "invalid_grant" });
  expect((await authorize({ ...params, state: "bad" })).status).toBe(400);
  expect((await authorize({ ...params, resource: "https://wrong.example/api/v1" })).status).toBe(400);
  const bad = await authorize({ ...params, redirect_uri: "http://127.0.0.1:49152/other" }, cookie);
  expect(bad.headers.get("location") ?? "").not.toContain("127.0.0.1:49152/other?");
  const again = await location(await authorize(params, cookie));
  const renewed = tokens.parse(await token({ ...exchange, code: again.searchParams.get("code")! }));
  expect(renewed.refresh_token).toEqual(expect.any(String));
  const restricted = await location(await authorize({ ...params, scope: "profile:read offline_access" }, cookie));
  const limited = tokens.parse(await token({ ...exchange, code: restricted.searchParams.get("code")! }));
  await expect(game.verify(`Bearer ${limited.access_token}`, "resources:download")).rejects.toMatchObject({
    code: "identity.insufficient_scope",
  });
  const wrongVerifier = await location(await authorize(params, cookie));
  expect(
    await token({
      ...exchange,
      code: wrongVerifier.searchParams.get("code")!,
      code_verifier: randomBytes(32).toString("base64url"),
    }),
  ).toMatchObject({ error: "invalid_grant" });
  await db.update(profile).set({ bannedAt: new Date() });
  await expect(game.verify(`Bearer ${renewed.access_token}`, "profile:read")).rejects.toMatchObject({
    code: "identity.account_restricted",
  });
  await revokeGameGrants(db, id);
  expect(await refresh(renewed.refresh_token)).toMatchObject({ error: "invalid_grant" });
  await client.close();
});
