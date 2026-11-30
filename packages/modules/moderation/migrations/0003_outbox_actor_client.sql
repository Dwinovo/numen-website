ALTER TABLE "moderation"."outbox" ADD COLUMN "actor_client" jsonb;--> statement-breakpoint
-- 还没分发的事件把原来的 IP 搬过来（端口和浏览器标识以前没记）
UPDATE "moderation"."outbox" SET "actor_client" = jsonb_build_object('ip', "actor_ip", 'port', null, 'userAgent', null) WHERE "actor_ip" IS NOT NULL;