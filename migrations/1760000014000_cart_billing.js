exports.up = (pgm) => pgm.sql(`
  CREATE TABLE commerce.coupons (
    code text PRIMARY KEY CHECK (code ~ '^[A-Z0-9_-]{3,32}$'),
    kind text NOT NULL CHECK (kind IN ('fixed', 'percent')),
    value bigint NOT NULL CHECK (value > 0 AND (kind <> 'percent' OR value <= 100)),
    minimum_irr bigint NOT NULL DEFAULT 0 CHECK (minimum_irr >= 0),
    starts_at timestamptz NOT NULL DEFAULT now(),
    ends_at timestamptz,
    active boolean NOT NULL DEFAULT true,
    CHECK (ends_at IS NULL OR ends_at > starts_at)
  );
  ALTER TABLE commerce.carts ADD COLUMN coupon_code text REFERENCES commerce.coupons(code);
  ALTER TABLE commerce.orders ADD COLUMN coupon_code text, ADD COLUMN tax_irr bigint NOT NULL DEFAULT 0 CHECK (tax_irr >= 0);
  ALTER TABLE commerce.orders DROP COLUMN total_irr,
    ADD COLUMN total_irr bigint GENERATED ALWAYS AS (subtotal_irr - discount_irr + shipping_irr + tax_irr) STORED;
`);

exports.down = (pgm) => pgm.sql(`
  ALTER TABLE commerce.orders DROP COLUMN total_irr, DROP COLUMN tax_irr, DROP COLUMN coupon_code,
    ADD COLUMN total_irr bigint GENERATED ALWAYS AS (subtotal_irr - discount_irr + shipping_irr) STORED;
  ALTER TABLE commerce.carts DROP COLUMN coupon_code;
  DROP TABLE commerce.coupons;
`);
