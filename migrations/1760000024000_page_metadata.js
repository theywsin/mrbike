exports.up = (pgm) => {
  for (const table of ["products", "categories", "brands", "blog_articles"]) {
    pgm.sql(`ALTER TABLE commerce.${table} ADD COLUMN seo_data jsonb NOT NULL DEFAULT '{}'::jsonb`);
  }
};
exports.down = (pgm) => {
  for (const table of ["products", "categories", "brands", "blog_articles"]) {
    pgm.sql(`ALTER TABLE commerce.${table} DROP COLUMN seo_data`);
  }
};
