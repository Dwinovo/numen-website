ALTER TABLE "catalog"."resource" ADD COLUMN "name_claimed_at" timestamp with time zone;--> statement-breakpoint
-- 先暂停投稿和审核。只回填待审和已公开的文件资源，保留隐藏、下架的占用。
-- 如存量有冲突，创建索引失败，迁移事务回滚，不能替作者改名。
UPDATE "catalog"."resource" r
SET "name_claimed_at" = coalesce(r.published_at, r.created_at)
WHERE EXISTS (
  SELECT 1 FROM "catalog"."resource_version" v
  WHERE v.resource_id = r.id AND v.payload->>'delivery' = 'package'
    AND v.status IN ('pending_review', 'published')
);
--> statement-breakpoint
CREATE UNIQUE INDEX "resource_install_name_key" ON "catalog"."resource" USING btree ("kind","name") WHERE "catalog"."resource"."name_claimed_at" is not null;