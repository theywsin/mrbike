exports.up = (pgm) => pgm.sql(`
  ALTER TABLE commerce.variants ADD COLUMN weight_g integer CHECK (weight_g>0),
    ADD COLUMN length_mm integer CHECK (length_mm>0), ADD COLUMN width_mm integer CHECK (width_mm>0),
    ADD COLUMN height_mm integer CHECK (height_mm>0);
`);

exports.down = (pgm) => pgm.sql(`
  ALTER TABLE commerce.variants DROP COLUMN weight_g,DROP COLUMN length_mm,DROP COLUMN width_mm,DROP COLUMN height_mm;
`);
