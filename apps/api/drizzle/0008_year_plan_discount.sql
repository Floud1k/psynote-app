-- Annual plan: 12 months of the monthly price minus 15%, switched on.
-- Only touches the seeded default (inactive, 180.00): a plan an admin already edited is left alone.
-- The Stripe Price follows on the next start (catalog sync).
UPDATE "plans" AS y
SET "price_minor" = round(m."price_minor" * 12 * 0.85)::integer,
    "currency" = m."currency",
    "active" = true
FROM "plans" AS m
WHERE y."key" = 'year'
  AND m."key" = 'month'
  AND y."active" = false
  AND y."price_minor" = 18000;
