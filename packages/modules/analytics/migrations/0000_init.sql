CREATE SCHEMA "analytics";
--> statement-breakpoint
CREATE TABLE "analytics"."counted_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "analytics"."metric_daily" (
	"metric" text NOT NULL,
	"day" date NOT NULL,
	"dimensions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"value" bigint NOT NULL,
	CONSTRAINT "metric_daily_metric_day_dimensions_pk" PRIMARY KEY("metric","day","dimensions")
);
--> statement-breakpoint
CREATE TABLE "analytics"."metric_unique" (
	"metric" text NOT NULL,
	"day" date NOT NULL,
	"dimensions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"hash" text NOT NULL,
	CONSTRAINT "metric_unique_metric_day_dimensions_hash_pk" PRIMARY KEY("metric","day","dimensions","hash")
);
