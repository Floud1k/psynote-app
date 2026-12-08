ALTER TABLE "user_settings" ADD COLUMN "onboarded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "clients" ADD COLUMN "timezone" varchar(64);--> statement-breakpoint
-- Accounts that already have settings have been using the app: no first-run setup for them.
UPDATE "user_settings" SET "onboarded_at" = now() WHERE "onboarded_at" IS NULL;
