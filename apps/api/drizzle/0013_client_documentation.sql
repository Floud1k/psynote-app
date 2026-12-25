ALTER TABLE "user_settings" ADD COLUMN "doc_profile" jsonb;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "identity_enc" "bytea";