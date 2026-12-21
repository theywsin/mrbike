exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE commerce.categories
      ADD COLUMN description text NOT NULL DEFAULT '',
      ADD COLUMN position integer NOT NULL DEFAULT 0 CHECK (position >= 0),
      ADD COLUMN image_key text CHECK (image_key ~ '^[0-9a-f]{64}[.](png|jpg|webp)$'),
      ADD COLUMN image_alt text NOT NULL DEFAULT '';
    CREATE INDEX categories_parent_position_idx ON commerce.categories(parent_id, position, name);
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP INDEX commerce.categories_parent_position_idx;
    ALTER TABLE commerce.categories DROP COLUMN image_alt, DROP COLUMN image_key,
      DROP COLUMN position, DROP COLUMN description;
  `);
};
