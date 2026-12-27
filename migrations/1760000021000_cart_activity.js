exports.up = (pgm) => pgm.sql(`
  ALTER TABLE commerce.carts ADD COLUMN last_activity_at timestamptz;
  UPDATE commerce.carts SET last_activity_at=created_at;
  ALTER TABLE commerce.carts ALTER COLUMN last_activity_at SET DEFAULT now(), ALTER COLUMN last_activity_at SET NOT NULL;
  CREATE INDEX carts_activity_idx ON commerce.carts(last_activity_at DESC,id);
  CREATE FUNCTION commerce.touch_cart_activity() RETURNS trigger LANGUAGE plpgsql AS $$
  BEGIN
    UPDATE commerce.carts SET last_activity_at=now() WHERE id=CASE WHEN TG_OP='DELETE' THEN OLD.cart_id ELSE NEW.cart_id END;
    RETURN NULL;
  END;
  $$;
  CREATE TRIGGER cart_item_activity AFTER INSERT OR UPDATE OR DELETE ON commerce.cart_items
    FOR EACH ROW EXECUTE FUNCTION commerce.touch_cart_activity();
`);

exports.down = (pgm) => pgm.sql(`
  DROP TRIGGER cart_item_activity ON commerce.cart_items;
  DROP FUNCTION commerce.touch_cart_activity();
  DROP INDEX commerce.carts_activity_idx;
  ALTER TABLE commerce.carts DROP COLUMN last_activity_at;
`);
