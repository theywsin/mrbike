exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE commerce.product_feedback (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      product_id uuid NOT NULL REFERENCES commerce.products(id) ON DELETE CASCADE,
      user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
      kind text NOT NULL CHECK (kind IN ('review', 'question')),
      rating smallint,
      body text NOT NULL CHECK (length(btrim(body)) BETWEEN 5 AND 1000),
      status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'rejected')),
      answer text CHECK (length(btrim(answer)) BETWEEN 5 AND 1000),
      created_at timestamptz NOT NULL DEFAULT now(),
      CHECK ((kind = 'review' AND rating IS NOT NULL AND rating BETWEEN 1 AND 5 AND answer IS NULL)
        OR (kind = 'question' AND rating IS NULL AND (status <> 'published' OR answer IS NOT NULL)))
    );
    CREATE UNIQUE INDEX feedback_one_review ON commerce.product_feedback (product_id, user_id) WHERE kind = 'review';
    CREATE UNIQUE INDEX feedback_one_pending_question ON commerce.product_feedback (product_id, user_id)
      WHERE kind = 'question' AND status = 'pending';
    CREATE INDEX feedback_public ON commerce.product_feedback (product_id, kind, created_at DESC) WHERE status = 'published';
    CREATE INDEX feedback_moderation ON commerce.product_feedback (status, created_at, id);
  `);
};

exports.down = (pgm) => pgm.sql("DROP TABLE commerce.product_feedback");
