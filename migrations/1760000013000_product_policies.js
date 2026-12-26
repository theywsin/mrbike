exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE commerce.products
      ADD COLUMN warranty_text text NOT NULL DEFAULT '' CHECK (char_length(warranty_text) <= 1200),
      ADD COLUMN return_policy_text text NOT NULL DEFAULT '' CHECK (char_length(return_policy_text) <= 1200)
  `);
};

exports.down = (pgm) => pgm.sql(`
  ALTER TABLE commerce.products DROP COLUMN warranty_text, DROP COLUMN return_policy_text
`);
