exports.up = (pgm) => {
  pgm.sql(`CREATE TABLE commerce.newsletter_subscribers (
    email text PRIMARY KEY CHECK (char_length(email) BETWEEN 3 AND 254),
    created_at timestamptz NOT NULL DEFAULT now()
  )`);
};

exports.down = (pgm) => pgm.sql("DROP TABLE commerce.newsletter_subscribers");
