CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE SCHEMA "catalog";
--> statement-breakpoint
CREATE TABLE "catalog"."resource" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"author_id" uuid NOT NULL,
	"name" text NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"license" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"latest_version_id" uuid,
	"published_at" timestamp with time zone,
	"last_released_at" timestamp with time zone,
	"download_count" bigint DEFAULT 0 NOT NULL,
	"like_count" bigint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog"."resource_tag" (
	"resource_id" uuid NOT NULL,
	"tag_key" text NOT NULL,
	CONSTRAINT "resource_tag_resource_id_tag_key_pk" PRIMARY KEY("resource_id","tag_key")
);
--> statement-breakpoint
CREATE TABLE "catalog"."resource_version" (
	"id" uuid PRIMARY KEY NOT NULL,
	"resource_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"version" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"status" text NOT NULL,
	"status_reason" text,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"license" text NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"payload" jsonb NOT NULL,
	"submitted_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"published_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "catalog"."tag" (
	"key" text PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"sort" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "tag_key_format" CHECK ("catalog"."tag"."key" ~ '^[a-z0-9-]+$')
);
--> statement-breakpoint
CREATE TABLE "catalog"."version_file" (
	"version_id" uuid NOT NULL,
	"path" text NOT NULL,
	"size" integer NOT NULL,
	"sha256" text NOT NULL,
	"content" text NOT NULL,
	CONSTRAINT "version_file_version_id_path_pk" PRIMARY KEY("version_id","path")
);
--> statement-breakpoint
ALTER TABLE "catalog"."resource_tag" ADD CONSTRAINT "resource_tag_resource_id_resource_id_fk" FOREIGN KEY ("resource_id") REFERENCES "catalog"."resource"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog"."resource_tag" ADD CONSTRAINT "resource_tag_tag_key_tag_key_fk" FOREIGN KEY ("tag_key") REFERENCES "catalog"."tag"("key") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog"."resource_version" ADD CONSTRAINT "resource_version_resource_id_resource_id_fk" FOREIGN KEY ("resource_id") REFERENCES "catalog"."resource"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog"."version_file" ADD CONSTRAINT "version_file_version_id_resource_version_id_fk" FOREIGN KEY ("version_id") REFERENCES "catalog"."resource_version"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "resource_kind_author_name_key" ON "catalog"."resource" USING btree ("kind","author_id","name");--> statement-breakpoint
CREATE INDEX "resource_author_idx" ON "catalog"."resource" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "resource_listing_idx" ON "catalog"."resource" USING btree ("kind","status","last_released_at");--> statement-breakpoint
CREATE INDEX "resource_search_idx" ON "catalog"."resource" USING gin (("name" || ' ' || "title" || ' ' || "summary") gin_trgm_ops);--> statement-breakpoint
CREATE INDEX "resource_tag_tag_idx" ON "catalog"."resource_tag" USING btree ("tag_key");--> statement-breakpoint
CREATE UNIQUE INDEX "resource_version_seq_key" ON "catalog"."resource_version" USING btree ("resource_id","seq");--> statement-breakpoint
CREATE UNIQUE INDEX "resource_version_version_key" ON "catalog"."resource_version" USING btree ("resource_id","version");--> statement-breakpoint
CREATE INDEX "resource_version_status_idx" ON "catalog"."resource_version" USING btree ("status");