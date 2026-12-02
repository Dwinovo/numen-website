DROP TABLE "catalog"."resource_tag" CASCADE;--> statement-breakpoint
DROP TABLE "catalog"."tag" CASCADE;--> statement-breakpoint
ALTER TABLE "catalog"."resource_version" DROP COLUMN "tags";