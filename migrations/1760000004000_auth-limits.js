exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE commerce.auth_limits (
      key text PRIMARY KEY,
      hits integer NOT NULL CHECK (hits > 0),
      expires_at timestamptz NOT NULL
    );
    CREATE INDEX auth_limits_expiry_idx ON commerce.auth_limits(expires_at);
    CREATE INDEX orders_user_date_idx ON commerce.orders(user_id, created_at DESC, id);
  `);
};

exports.down = (pgm) => {
  pgm.sql("DROP INDEX commerce.orders_user_date_idx; DROP TABLE commerce.auth_limits");
};
