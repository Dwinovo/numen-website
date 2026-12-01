ALTER TABLE "engagement"."comment" ADD COLUMN "reply_to_id" uuid;--> statement-breakpoint
ALTER TABLE "engagement"."comment" ADD CONSTRAINT "comment_reply_to_id_comment_id_fk" FOREIGN KEY ("reply_to_id") REFERENCES "engagement"."comment"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- 之前只能回复顶层评论，已有的回复回复的就是它所在的那条
UPDATE "engagement"."comment" SET "reply_to_id" = "parent_id" WHERE "parent_id" IS NOT NULL;
