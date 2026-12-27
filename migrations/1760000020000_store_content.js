exports.up = (pgm) => pgm.sql(`
  CREATE TABLE commerce.store_content (
    id uuid PRIMARY KEY CHECK (id='00000000-0000-4000-8000-000000000001'),
    content jsonb NOT NULL DEFAULT '{}'::jsonb,
    image_key text, image_alt text NOT NULL DEFAULT '',
    mobile_key text, mobile_alt text NOT NULL DEFAULT '',
    seal_key text, seal_alt text NOT NULL DEFAULT ''
  );
  INSERT INTO commerce.store_content(id) VALUES ('00000000-0000-4000-8000-000000000001');
`);
exports.down = (pgm) => pgm.sql("DROP TABLE commerce.store_content");
