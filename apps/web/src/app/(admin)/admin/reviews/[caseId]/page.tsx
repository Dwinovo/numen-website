import { LICENSES } from "@numen/composition/content";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminAction } from "@/components/admin/AdminAction";
import { Facts } from "@/components/admin/Facts";
import { CASE_STATUS, CASE_TONE, formatTime, VERDICT, VERDICT_TONE } from "@/components/admin/labels";
import { PageHeader } from "@/components/admin/PageHeader";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin/ui/card";
import { FileBrowser } from "@/components/catalog/FileBrowser";
import { requireSection, usersByIds } from "@/server/admin";
import { container } from "@/server/container";
import { kindByKey } from "@/server/kinds";

export const metadata: Metadata = { title: "审核" };

type Props = { params: Promise<{ caseId: string }> };

const OPEN = new Set(["screening", "pending"]);

/** 审核一个版本：左边是提交的信息和全部文件，右边是处理和检查记录，看完通过或拒绝 */
export default async function ReviewCasePage({ params }: Props) {
  const { actor } = await requireSection("/admin/reviews");
  const { moderation, catalog } = container();
  const detail = await moderation.review.detail((await params).caseId, actor);
  if (!detail) notFound();
  const { case: c, records } = detail;
  const material = await catalog.versionForReview(c.versionId);
  const kind = kindByKey(c.kind);
  const users = await usersByIds([c.authorId, ...records.map((r) => r.actorId)]);
  const author = users.get(c.authorId);
  const license = material ? (LICENSES.find((l) => l.key === material.license)?.label ?? material.license) : "";

  return (
    <>
      <PageHeader
        back={{ href: "/admin/reviews", label: "审核" }}
        title={
          <>
            {c.title} <span className="font-normal text-muted-foreground">{c.version}</span>
          </>
        }
        description={
          <>
            {kind?.label ?? c.kind} ·{" "}
            {author ? (
              <Link className="hover:underline" href={`/admin/users/${c.authorId}`}>
                @{author.username}
              </Link>
            ) : (
              "未知作者"
            )}{" "}
            · <code className="font-mono">{c.name}</code> · {formatTime(c.submittedAt)} 提交
          </>
        }
        actions={<StatusBadge tone={CASE_TONE[c.status]}>{CASE_STATUS[c.status]}</StatusBadge>}
      />

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid min-w-0 gap-4">
          {material ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>提交的信息</CardTitle>
                </CardHeader>
                <CardContent>
                  <Facts
                    items={[
                      ["显示名", material.title],
                      ["简介", material.summary],
                      ["许可证", license],
                      ["更新说明", material.notes || "—"],
                    ]}
                  />
                </CardContent>
              </Card>
              {material.payload.delivery === "link" ? (
                <Card>
                  <CardHeader>
                    <CardTitle>链接</CardTitle>
                    <CardDescription>资源放在别的平台上，点开核对内容</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ul className="grid gap-2 text-sm">
                      {material.payload.links.map((l) => (
                        <li key={l.url} className="break-all">
                          <span className="text-muted-foreground">{l.platform}：</span>
                          <a
                            className="text-primary hover:underline"
                            href={l.url}
                            target="_blank"
                            rel="noopener noreferrer nofollow"
                          >
                            {l.url}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardHeader>
                    <CardTitle>文件</CardTitle>
                    <CardDescription>共 {material.files.length} 个，点左边的文件查看内容</CardDescription>
                  </CardHeader>
                  <CardContent className="site-content">
                    <FileBrowser
                      versionId={material.versionId}
                      files={material.files.map(({ path, size }) => ({ path, size }))}
                      initialPath={material.payload.readmePath}
                      initialContent={null}
                      preloaded={Object.fromEntries(material.files.map((f) => [f.path, f.content]))}
                    />
                  </CardContent>
                </Card>
              )}
            </>
          ) : (
            <Card>
              <CardContent className="py-10 text-center text-sm text-muted-foreground">
                这个版本的内容找不到了
              </CardContent>
            </Card>
          )}
        </div>

        <div className="grid gap-4 lg:sticky lg:top-20">
          {OPEN.has(c.status) ? (
            <Card>
              <CardHeader>
                <CardTitle>处理</CardTitle>
                <CardDescription>
                  通过后立即公开；拒绝要写原因，作者能看到，改好后可以用新版本号重新提交
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <AdminAction
                  size="default"
                  endpoint={`/api/moderation/cases/${c.id}/decision`}
                  body={{ approve: true }}
                  label="通过"
                  tone="primary"
                  confirm={`通过「${c.title}」${c.version}，立即公开。`}
                />
                <AdminAction
                  size="default"
                  endpoint={`/api/moderation/cases/${c.id}/decision`}
                  body={{ approve: false }}
                  label="拒绝"
                  tone="danger"
                  reason={{
                    label: "拒绝原因（作者能看到）",
                    placeholder: "比如：说明太简略，看不出这个技能能做什么",
                    required: true,
                  }}
                />
              </CardContent>
            </Card>
          ) : (
            c.reason && (
              <Card>
                <CardHeader>
                  <CardTitle>结论</CardTitle>
                </CardHeader>
                <CardContent className="text-sm">{c.reason}</CardContent>
              </Card>
            )
          )}

          <Card>
            <CardHeader>
              <CardTitle>检查记录</CardTitle>
            </CardHeader>
            <CardContent>
              {records.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {c.status === "screening" ? "自动检查还在进行。" : "没有配置自动检查，直接进入人工审核。"}
                </p>
              ) : (
                <ol className="grid gap-4">
                  {records.map((r) => {
                    const who = r.actorId ? users.get(r.actorId) : undefined;
                    return (
                      <li key={r.step} className="grid gap-1 border-l-2 pl-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{r.label}</span>
                          <StatusBadge tone={VERDICT_TONE[r.verdict]}>{VERDICT[r.verdict]}</StatusBadge>
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {who ? `@${who.username} · ` : ""}
                          {formatTime(r.createdAt)}
                        </span>
                        {r.reasons.map((reason) => (
                          <p key={reason} className="text-sm">
                            {reason}
                          </p>
                        ))}
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}
