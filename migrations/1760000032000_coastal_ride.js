exports.up = pgm => pgm.sql(`
  ALTER TABLE commerce.coupons ADD COLUMN ride_owner text,
    ADD COLUMN ride_day date, ADD COLUMN redeemed_order uuid REFERENCES commerce.orders(id),
    ADD CONSTRAINT unique_ride_day UNIQUE(ride_owner,ride_day);
  CREATE TABLE commerce.riders (
    user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
    run uuid NOT NULL, seed bigint NOT NULL, started timestamptz NOT NULL DEFAULT now(),
    best integer NOT NULL DEFAULT 0, result jsonb
  );
`);
exports.down = pgm => pgm.sql(`
  DROP TABLE commerce.riders;
  UPDATE commerce.coupons SET active=false WHERE ride_owner IS NOT NULL;
  ALTER TABLE commerce.coupons DROP COLUMN ride_day, DROP COLUMN ride_owner, DROP COLUMN redeemed_order;
`);
