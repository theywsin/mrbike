exports.up = (pgm) => pgm.sql(`
  CREATE TABLE commerce.home_campaigns (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    description text NOT NULL,
    href text NOT NULL,
    action_label text NOT NULL,
    position integer NOT NULL CHECK (position BETWEEN 0 AND 999),
    active boolean NOT NULL DEFAULT false,
    starts_at timestamptz,
    ends_at timestamptz,
    image_key text,
    CHECK (starts_at IS NULL OR ends_at IS NULL OR starts_at < ends_at)
  );
`);

exports.down = (pgm) => pgm.sql("DROP TABLE commerce.home_campaigns");
