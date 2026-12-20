exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE commerce.order_reservations (
      order_id uuid PRIMARY KEY REFERENCES commerce.orders(id),
      state text NOT NULL DEFAULT 'held' CHECK (state IN ('held', 'released', 'consumed'))
    );

    ALTER TABLE commerce.orders ADD COLUMN shipping_method text;
    ALTER TABLE commerce.payments ADD COLUMN review_reason text;
    CREATE UNIQUE INDEX payments_pending_order_idx
      ON commerce.payments(order_id) WHERE status = 'pending';

    CREATE TABLE commerce.sandbox_payments (
      authority text PRIMARY KEY,
      payment_id uuid NOT NULL UNIQUE REFERENCES commerce.payments(id),
      amount_irr bigint NOT NULL CHECK (amount_irr >= 0),
      reference text UNIQUE,
      outcome text NOT NULL DEFAULT 'pending'
        CHECK (outcome IN ('pending', 'paid', 'failed', 'cancelled')),
      CHECK ((outcome = 'paid') = (reference IS NOT NULL))
    );
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP TABLE commerce.sandbox_payments;
    DROP INDEX commerce.payments_pending_order_idx;
    ALTER TABLE commerce.payments DROP COLUMN review_reason;
    ALTER TABLE commerce.orders DROP COLUMN shipping_method;
    DROP TABLE commerce.order_reservations;
  `);
};
