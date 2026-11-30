import { z } from "zod";
import { container } from "@/server/container";
import { mutation } from "@/server/http";

const body = z.object({
  kind: z.string().min(1).max(32),
  name: z.string().max(64).optional(),
  title: z.string().max(80).optional(),
  summary: z.string().max(400).optional(),
  license: z.string().min(1).max(64),
  tags: z.array(z.string().max(40)).max(10),
  version: z.string().min(1).max(32),
  notes: z.string().max(4000).optional(),
  links: z.array(z.object({ platform: z.string().max(32), url: z.string().max(500) })).max(10),
});

/** 发布外链类资源（插件） */
export const POST = mutation(async ({ request, viewer, actor }) => {
  const input = body.parse(await request.json());
  return container().publishing.publishLinks(
    {
      kind: input.kind,
      authorId: viewer.userId,
      input: { name: input.name, title: input.title, summary: input.summary },
      license: input.license,
      tags: input.tags,
      version: input.version,
      notes: input.notes ?? "",
      links: input.links,
    },
    actor,
  );
});
