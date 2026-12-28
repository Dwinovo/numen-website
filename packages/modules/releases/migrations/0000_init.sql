CREATE SCHEMA "releases";
--> statement-breakpoint
CREATE TABLE "releases"."outbox" (
	"id" uuid PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"payload" jsonb NOT NULL,
	"actor_id" uuid,
	"actor_client" jsonb,
	"occurred_at" timestamp with time zone NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_error" text
);
--> statement-breakpoint
CREATE TABLE "releases"."release" (
	"id" uuid PRIMARY KEY NOT NULL,
	"mc" text NOT NULL,
	"version" text NOT NULL,
	"channel" text NOT NULL,
	"commit" text NOT NULL,
	"changelog" text NOT NULL,
	"published_at" timestamp with time zone NOT NULL,
	"withdrawn_at" timestamp with time zone,
	"withdraw_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "releases"."release_file" (
	"release_id" uuid NOT NULL,
	"loader" text NOT NULL,
	"name" text NOT NULL,
	"object_key" text NOT NULL,
	"size" bigint NOT NULL,
	"sha256" text NOT NULL,
	CONSTRAINT "release_file_release_id_loader_pk" PRIMARY KEY("release_id","loader")
);
--> statement-breakpoint
ALTER TABLE "releases"."release_file" ADD CONSTRAINT "release_file_release_id_release_id_fk" FOREIGN KEY ("release_id") REFERENCES "releases"."release"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "outbox_next_attempt_idx" ON "releases"."outbox" USING btree ("next_attempt_at");--> statement-breakpoint
CREATE UNIQUE INDEX "release_target_uniq" ON "releases"."release" USING btree ("mc","version","channel");--> statement-breakpoint
CREATE UNIQUE INDEX "release_file_key_uniq" ON "releases"."release_file" USING btree ("object_key");