exports.up = (pgm) => pgm.sql(`
  ALTER TABLE commerce.categories ADD COLUMN filter_keys text[] NOT NULL DEFAULT '{}'
    CHECK (cardinality(filter_keys) <= 8);
`);
exports.down = (pgm) => pgm.sql("ALTER TABLE commerce.categories DROP COLUMN filter_keys");
