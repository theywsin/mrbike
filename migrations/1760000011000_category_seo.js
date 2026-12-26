exports.up = (pgm) => pgm.sql(`
  ALTER TABLE commerce.categories
    ADD COLUMN seo_title varchar(70) NOT NULL DEFAULT '',
    ADD COLUMN seo_description varchar(180) NOT NULL DEFAULT '';
`);
exports.down = (pgm) => pgm.sql("ALTER TABLE commerce.categories DROP COLUMN seo_title, DROP COLUMN seo_description");
