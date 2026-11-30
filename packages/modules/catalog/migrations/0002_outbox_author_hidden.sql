CREATE TABLE "catalog"."outbox" (
	"id" uuid PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"actor_id" uuid,
	"actor_ip" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text
);
--> statement-breakpoint
ALTER TABLE "catalog"."resource" ADD COLUMN "author_hidden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "outbox_next_attempt_idx" ON "catalog"."outbox" USING btree ("next_attempt_at");