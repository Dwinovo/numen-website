ALTER TABLE "identity"."profile" ALTER COLUMN "phone" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "identity"."profile" ALTER COLUMN "phone_verified_at" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "identity"."profile" ADD COLUMN "kind" text DEFAULT 'person' NOT NULL;--> statement-breakpoint
ALTER TABLE "identity"."profile" ADD CONSTRAINT "profile_person_phone" CHECK ("identity"."profile"."kind" = 'system' or ("identity"."profile"."phone" is not null and "identity"."profile"."phone_verified_at" is not null));