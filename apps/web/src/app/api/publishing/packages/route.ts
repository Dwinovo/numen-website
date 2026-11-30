import { AppError } from "@numen/kernel";
import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

/** 整个请求的上限：文件包最大的类型（技能）2MB，加上表单字段和编码开销 */
const MAX_BODY_BYTES = 3 * 1024 * 1024;

const fields = z.object({
  kind: z.string().min(1).max(32),
  name: z.string().max(64).optional(),
  title: z.string().max(80).optional(),
  summary: z.string().max(400).optional(),
  license: z.string().min(1).max(64),
  tags: z.array(z.string().max(40)).max(10),
  version: z.string().min(1).max(32),
  notes: z.string().max(4000).optional(),
});

/**
 * 发布文件包类资源（技能、人设）：multipart 表单，files 和 paths 一一对应（paths 是文件夹里的相对路径）。
 * 文件总共只有几 MB 的文本，而且服务器本来就要逐个检查、存一份预览，所以直接传到这里，不走对象存储直传。
 */
export const POST = mutation(async ({ request, viewer, actor }) => {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) {
    throw new AppError("invalid", "publishing.too_large", "文件太大了");
  }
  const form = await request.formData();
  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" && value.trim() !== "" ? value : undefined;
  };
  const input = fields.parse({
    kind: text("kind"),
    name: text("name"),
    title: text("title"),
    summary: text("summary"),
    license: text("license"),
    tags: form.getAll("tags").filter((t) => typeof t === "string"),
    version: text("version"),
    notes: text("notes"),
  });
  const uploads = form.getAll("files");
  const paths = form.getAll("paths");
  if (uploads.length !== paths.length || uploads.some((f) => typeof f === "string")) {
    throw new AppError("invalid", "request.invalid", "文件和路径对不上");
  }
  const files = await Promise.all(
    (uploads as File[]).map(async (file, i) => ({
      path: String(paths[i]),
      bytes: new Uint8Array(await file.arrayBuffer()),
    })),
  );
  return container().publishing.publishPackage(
    {
      kind: input.kind,
      authorId: viewer.userId,
      input: { name: input.name, title: input.title, summary: input.summary },
      license: input.license,
      tags: input.tags,
      version: input.version,
      notes: input.notes ?? "",
      files,
    },
    actor,
  );
});
