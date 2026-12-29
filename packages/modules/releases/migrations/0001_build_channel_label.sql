-- 发布版本号成为一个 MC 版本里的唯一键（实时构建同一个版本号有很多份，按提交区分）；已有的行按版本号和渠道补上
ALTER TABLE "releases"."release" ADD COLUMN "label" text;--> statement-breakpoint
UPDATE "releases"."release" SET "label" = CASE WHEN "channel" = 'release' THEN "version" ELSE "version" || '-' || "channel" END;--> statement-breakpoint
ALTER TABLE "releases"."release" ALTER COLUMN "label" SET NOT NULL;--> statement-breakpoint
DROP INDEX "releases"."release_target_uniq";--> statement-breakpoint
CREATE UNIQUE INDEX "release_label_uniq" ON "releases"."release" USING btree ("mc","label");
