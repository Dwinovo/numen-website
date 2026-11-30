DROP INDEX "moderation"."sanction_resource_idx";--> statement-breakpoint
ALTER TABLE "moderation"."sanction" ALTER COLUMN "target_type" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "moderation"."sanction" ALTER COLUMN "target_id" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "sanction_target_idx" ON "moderation"."sanction" USING btree ("target_type","target_id","created_at");--> statement-breakpoint
ALTER TABLE "moderation"."sanction" DROP COLUMN "resource_id";