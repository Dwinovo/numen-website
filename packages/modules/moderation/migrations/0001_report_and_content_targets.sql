CREATE TABLE "moderation"."report" (
	"id" uuid PRIMARY KEY NOT NULL,
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"reporter_id" uuid NOT NULL,
	"reason" text NOT NULL,
	"detail" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"handled_by" uuid,
	"handled_at" timestamp with time zone,
	"note" text
);
--> statement-breakpoint
ALTER TABLE "moderation"."sanction" ADD COLUMN "target_type" text;--> statement-breakpoint
ALTER TABLE "moderation"."sanction" ADD COLUMN "target_id" uuid;--> statement-breakpoint
CREATE UNIQUE INDEX "report_open_key" ON "moderation"."report" USING btree ("target_type","target_id","reporter_id") WHERE "moderation"."report"."status" = 'open';--> statement-breakpoint
CREATE INDEX "report_target_idx" ON "moderation"."report" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "report_status_idx" ON "moderation"."report" USING btree ("status","created_at");--> statement-breakpoint
UPDATE "moderation"."sanction" SET "target_type" = 'resource', "target_id" = "resource_id" WHERE "target_type" IS NULL;
