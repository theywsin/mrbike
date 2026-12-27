exports.up = (pgm) => pgm.sql(`
  ALTER TABLE commerce.orders ADD COLUMN fee_irr bigint NOT NULL DEFAULT 0 CHECK (fee_irr >= 0);
  ALTER TABLE commerce.orders DROP COLUMN total_irr,
    ADD COLUMN total_irr bigint GENERATED ALWAYS AS (subtotal_irr - discount_irr + shipping_irr + tax_irr + fee_irr) STORED;
`);

exports.down = (pgm) => pgm.sql(`
  DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM commerce.orders WHERE fee_irr <> 0) THEN
      RAISE EXCEPTION 'Cannot remove fees from existing orders';
    END IF;
  END $$;
  ALTER TABLE commerce.orders DROP COLUMN total_irr, DROP COLUMN fee_irr,
    ADD COLUMN total_irr bigint GENERATED ALWAYS AS (subtotal_irr - discount_irr + shipping_irr + tax_irr) STORED;
`);
