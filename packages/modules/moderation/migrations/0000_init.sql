CREATE SCHEMA "moderation";
--> statement-breakpoint
CREATE TABLE "moderation"."outbox" (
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
CREATE TABLE "moderation"."review_case" (
	"id" uuid PRIMARY KEY NOT NULL,
	"version_id" uuid NOT NULL,
	"resource_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"author_id" uuid NOT NULL,
	"name" text NOT NULL,
	"version" text NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'screening' NOT NULL,
	"flagged" boolean DEFAULT false NOT NULL,
	"submitted_at" timestamp with time zone NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by" uuid,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moderation"."review_record" (
	"id" uuid PRIMARY KEY NOT NULL,
	"case_id" uuid NOT NULL,
	"step" text NOT NULL,
	"verdict" text NOT NULL,
	"reasons" text[] DEFAULT '{}'::text[] NOT NULL,
	"actor_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "moderation"."sanction" (
	"id" uuid PRIMARY KEY NOT NULL,
	"resource_id" uuid NOT NULL,
	"action" text NOT NULL,
	"reason" text NOT NULL,
	"actor_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "moderation"."review_record" ADD CONSTRAINT "review_record_case_id_review_case_id_fk" FOREIGN KEY ("case_id") REFERENCES "moderation"."review_case"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "outbox_next_attempt_idx" ON "moderation"."outbox" USING btree ("next_attempt_at");--> statement-breakpoint
CREATE UNIQUE INDEX "review_case_version_key" ON "moderation"."review_case" USING btree ("version_id");--> statement-breakpoint
CREATE INDEX "review_case_queue_idx" ON "moderation"."review_case" USING btree ("status","submitted_at");--> statement-breakpoint
CREATE INDEX "review_case_resource_idx" ON "moderation"."review_case" USING btree ("resource_id");--> statement-breakpoint
CREATE UNIQUE INDEX "review_record_case_step_key" ON "moderation"."review_record" USING btree ("case_id","step");--> statement-breakpoint
CREATE INDEX "sanction_resource_idx" ON "moderation"."sanction" USING btree ("resource_id","created_at");