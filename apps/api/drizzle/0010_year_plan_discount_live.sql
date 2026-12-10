-- The year plan was switched on by hand at the full 12 x monthly price, so 0008 left it alone.
-- Owner's decision: a year is 15% cheaper than twelve months. Applies only while the year still
-- costs exactly twelve monthly prices (any other price set in the admin panel is kept).
-- The Stripe Price follows on the next start (catalog sync); running subscriptions keep their price.
UPDATE "plans" AS y
SET "price_minor" = round(m."price_minor" * 12 * 0.85)::integer
FROM "plans" AS m
WHERE y."key" = 'year'
  AND m."key" = 'month'
  AND y."currency" = m."currency"
  AND y."price_minor" = m."price_minor" * 12;
