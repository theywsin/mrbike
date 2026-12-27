exports.up = (pgm) => pgm.sql(`
  ALTER TABLE commerce.orders ADD COLUMN fulfillment_stage text
    CHECK(fulfillment_stage IN ('processing','ready','posted'));
`);
exports.down = (pgm) => pgm.sql("ALTER TABLE commerce.orders DROP COLUMN fulfillment_stage");
