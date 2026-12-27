exports.up = (pgm) => pgm.sql("ALTER TABLE commerce.variants ADD COLUMN preorder boolean NOT NULL DEFAULT false");
exports.down = (pgm) => pgm.sql("ALTER TABLE commerce.variants DROP COLUMN preorder");
