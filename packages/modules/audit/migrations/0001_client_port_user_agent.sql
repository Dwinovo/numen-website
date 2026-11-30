ALTER TABLE "audit"."audit_log" ADD COLUMN "port" integer;--> statement-breakpoint
ALTER TABLE "audit"."audit_log" ADD COLUMN "user_agent" text;--> statement-breakpoint
CREATE INDEX "audit_log_ip_idx" ON "audit"."audit_log" USING btree ("ip","occurred_at");