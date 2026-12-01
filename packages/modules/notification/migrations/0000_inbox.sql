CREATE SCHEMA "notification";
--> statement-breakpoint
CREATE TABLE "notification"."inbox" (
	"id" uuid PRIMARY KEY NOT NULL,
	"recipient_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"params" jsonb NOT NULL,
	"subject_type" text,
	"subject_id" uuid,
	"source_event_id" uuid NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "inbox_source_key" ON "notification"."inbox" USING btree ("source_event_id","recipient_id","kind");--> statement-breakpoint
CREATE INDEX "inbox_recipient_idx" ON "notification"."inbox" USING btree ("recipient_id","created_at");