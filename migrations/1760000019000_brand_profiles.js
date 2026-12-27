exports.up = (pgm) => pgm.sql(`
  ALTER TABLE commerce.brands
    ADD COLUMN description text NOT NULL DEFAULT '',
    ADD COLUMN position integer NOT NULL DEFAULT 0 CHECK(position >= 0),
    ADD COLUMN image_key text,
    ADD COLUMN image_alt text NOT NULL DEFAULT '',
    ADD COLUMN seo_title text NOT NULL DEFAULT '',
    ADD COLUMN seo_description text NOT NULL DEFAULT '';
`);

exports.down = (pgm) => pgm.sql(`
  ALTER TABLE commerce.brands DROP COLUMN description,DROP COLUMN position,DROP COLUMN image_key,
    DROP COLUMN image_alt,DROP COLUMN seo_title,DROP COLUMN seo_description;
`);
