-- Prices move to EUR: 15 €/month. Only the untouched seeded BYN plans are changed, so plans an
-- admin has already edited stay as they are. On a fresh database this is a no-op (the seed runs
-- after migrations and inserts the EUR plans).
UPDATE "plans" SET "price_minor" = 1500, "currency" = 'EUR' WHERE "key" = 'month' AND "currency" = 'BYN' AND "price_minor" = 1000;--> statement-breakpoint
UPDATE "plans" SET "price_minor" = 9000, "currency" = 'EUR', "active" = false WHERE "key" = 'half' AND "currency" = 'BYN' AND "price_minor" = 5000;--> statement-breakpoint
UPDATE "plans" SET "price_minor" = 18000, "currency" = 'EUR', "active" = false WHERE "key" = 'year' AND "currency" = 'BYN' AND "price_minor" = 8000;
