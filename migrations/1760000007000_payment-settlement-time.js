exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE commerce.payments ADD COLUMN paid_at timestamptz;
    CREATE INDEX payments_paid_at_idx ON commerce.payments ((coalesce(paid_at, created_at)))
      WHERE status = 'paid';
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP INDEX commerce.payments_paid_at_idx;
    ALTER TABLE commerce.payments DROP COLUMN paid_at;
  `);
};
