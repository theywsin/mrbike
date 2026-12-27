exports.up = (pgm) => pgm.sql("ALTER TABLE commerce.payments ADD COLUMN merchant_cipher text");
exports.down = (pgm) => pgm.sql("ALTER TABLE commerce.payments DROP COLUMN merchant_cipher");
