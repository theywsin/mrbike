exports.up = (pgm) => pgm.sql(`
  CREATE TABLE commerce.blog_articles (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    slug text NOT NULL UNIQUE,
    title text NOT NULL,
    summary text NOT NULL,
    body text NOT NULL,
    category text NOT NULL,
    image_key text,
    image_alt text NOT NULL DEFAULT '',
    seo_title text NOT NULL DEFAULT '',
    seo_description text NOT NULL DEFAULT '',
    published_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX blog_articles_published_idx ON commerce.blog_articles (published_at DESC, id);
  ALTER TABLE commerce.variants ADD COLUMN image_key text, ADD COLUMN image_alt text NOT NULL DEFAULT '';
  ALTER TABLE commerce.order_items ADD COLUMN variant_attributes jsonb NOT NULL DEFAULT '{}'::jsonb;
`);

exports.down = (pgm) => pgm.sql(`
  ALTER TABLE commerce.order_items DROP COLUMN variant_attributes;
  ALTER TABLE commerce.variants DROP COLUMN image_alt, DROP COLUMN image_key;
  DROP TABLE commerce.blog_articles;
`);
