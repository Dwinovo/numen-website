import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { describe, expect, it } from "vitest";
import { GithubActionsVerifier } from "./github-actions";

const WORKFLOW = "Dwinovo/minecraft-numen/.github/workflows/publish.yml";
const BUILD = "Dwinovo/minecraft-numen/.github/workflows/build.yml";

async function setup() {
  const { privateKey, publicKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "k1", alg: "RS256" };
  const verifier = new GithubActionsVerifier({
    audience: "https://numenai.cn",
    repositoryId: "123",
    workflows: [WORKFLOW, BUILD],
    keys: createLocalJWKSet({ keys: [jwk] }),
  });
  const sign = (claims: Record<string, unknown>, issuer = "https://token.actions.githubusercontent.com") =>
    new SignJWT({
      repository: "Dwinovo/minecraft-numen",
      repository_id: "123",
      workflow_ref: `${WORKFLOW}@refs/heads/1.21.1`,
      ref: "refs/heads/1.21.1",
      event_name: "workflow_dispatch",
      sha: "a".repeat(40),
      run_id: "42",
      run_attempt: "2",
      ...claims,
    })
      .setProtectedHeader({ alg: "RS256", kid: "k1" })
      .setIssuer(issuer)
      .setAudience("https://numenai.cn")
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
  return { verifier, sign };
}

describe("GitHub Actions OIDC", () => {
  it("认出允许的仓库和工作流，给出分支、提交和运行地址", async () => {
    const { verifier, sign } = await setup();
    expect(await verifier.verify(await sign({}))).toEqual({
      workflow: WORKFLOW,
      event: "workflow_dispatch",
      branch: "1.21.1",
      commit: "a".repeat(40),
      run: "https://github.com/Dwinovo/minecraft-numen/actions/runs/42/attempts/2",
    });
    expect(await verifier.verify(await sign({ ref: "refs/tags/v1" }))).toMatchObject({ branch: null });
    expect(
      await verifier.verify(await sign({ workflow_ref: `${BUILD}@refs/heads/1.21.1`, event_name: "push" })),
    ).toMatchObject({ workflow: BUILD, event: "push" });
  });

  it("别的仓库、别的工作流、别的签发方、签名不对的都不认", async () => {
    const { verifier, sign } = await setup();
    expect(await verifier.verify(await sign({ repository_id: "999" }))).toBeNull();
    expect(
      await verifier.verify(await sign({ workflow_ref: "Dwinovo/minecraft-numen/.github/workflows/other.yml@x" })),
    ).toBeNull();
    expect(await verifier.verify(await sign({}, "https://example.com"))).toBeNull();
    const other = await setup();
    expect(await verifier.verify(await other.sign({}))).toBeNull();
    expect(await verifier.verify("not-a-token")).toBeNull();
  });
});
