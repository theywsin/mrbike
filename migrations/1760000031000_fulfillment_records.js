exports.up = (pgm) => pgm.sql(`
  ALTER TABLE commerce.order_items ADD COLUMN parcel jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(parcel)='object');
  ALTER TABLE commerce.orders ADD COLUMN cancelled_at timestamptz;
  ALTER TABLE commerce.sms_outbox ADD COLUMN delivery_status text CHECK (delivery_status IN ('delivered','undelivered'));
`);

exports.down = (pgm) => pgm.sql(`
  ALTER TABLE commerce.sms_outbox DROP COLUMN delivery_status;
  ALTER TABLE commerce.orders DROP COLUMN cancelled_at;
  ALTER TABLE commerce.order_items DROP COLUMN parcel;
`);
