exports.up = (pgm) => pgm.sql(`
  ALTER TABLE commerce.products ADD COLUMN home_position integer
    CHECK (home_position BETWEEN 0 AND 999);
  CREATE INDEX products_home_position ON commerce.products (home_position, id)
    WHERE active AND home_position IS NOT NULL;
`);

exports.down = (pgm) => pgm.sql("ALTER TABLE commerce.products DROP COLUMN home_position");
