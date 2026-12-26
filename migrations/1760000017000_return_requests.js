exports.up = (pgm) => pgm.sql(`
  CREATE TABLE commerce.return_requests (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id uuid NOT NULL REFERENCES commerce.orders(id),
    kind text NOT NULL CHECK (kind IN ('return', 'exchange')),
    reason text NOT NULL CHECK (length(reason) BETWEEN 10 AND 1000),
    status text NOT NULL DEFAULT 'pending'
      CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'completed')),
    response text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE UNIQUE INDEX return_requests_one_open ON commerce.return_requests (order_id)
    WHERE status IN ('pending', 'approved', 'completed');
  CREATE INDEX return_requests_order_history ON commerce.return_requests (order_id, created_at DESC);
  CREATE INDEX return_requests_queue ON commerce.return_requests (status, created_at DESC);
`);

exports.down = (pgm) => pgm.sql("DROP TABLE commerce.return_requests");
