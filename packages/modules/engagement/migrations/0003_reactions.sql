CREATE TABLE "engagement"."reaction" (
	"kind" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	CONSTRAINT "reaction_kind_target_type_target_id_user_id_pk" PRIMARY KEY("kind","target_type","target_id","user_id")
);
--> statement-breakpoint
CREATE INDEX "reaction_user_idx" ON "engagement"."reaction" USING btree ("user_id","kind","created_at");