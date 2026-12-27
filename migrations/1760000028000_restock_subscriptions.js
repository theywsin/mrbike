exports.up = (pgm) => pgm.sql(`
  CREATE TABLE commerce.restock_subscriptions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    variant_id uuid NOT NULL REFERENCES commerce.variants(id) ON DELETE CASCADE,
    user_id text NOT NULL REFERENCES public."user"(id) ON DELETE CASCADE,
    queued_at timestamptz,
    UNIQUE(variant_id,user_id)
  );
  CREATE FUNCTION commerce.queue_restock_sms() RETURNS trigger LANGUAGE plpgsql AS $$
  DECLARE changed_id uuid;
  BEGIN
    changed_id := (CASE WHEN TG_TABLE_NAME='inventory' THEN to_jsonb(NEW)->>'variant_id' ELSE to_jsonb(NEW)->>'id' END)::uuid;
    WITH eligible AS (
      SELECT r.id,r.user_id,u."phoneNumber",p.title,v.sku FROM commerce.restock_subscriptions r
      JOIN commerce.variants v ON v.id=r.variant_id AND v.active AND NOT v.preorder
      JOIN commerce.products p ON p.id=v.product_id AND p.active
      JOIN commerce.inventory i ON i.variant_id=v.id AND i.on_hand>i.reserved
      JOIN public."user" u ON u.id=r.user_id AND u."phoneNumberVerified"
      CROSS JOIN commerce.sms_settings s
      WHERE r.variant_id=changed_id AND r.queued_at IS NULL
        AND u."phoneNumber" ~ '^[+]989[0-9]{9}$' AND s.templates -> 'restock' ->> 'enabled'='true'
    ), sent_to_queue AS (
      INSERT INTO commerce.sms_outbox(event_key,kind,user_id,phone,arguments)
      SELECT 'restock:' || id,'restock',user_id,"phoneNumber",jsonb_build_array(title,sku) FROM eligible
      ON CONFLICT(event_key) DO NOTHING RETURNING event_key
    )
    UPDATE commerce.restock_subscriptions r SET queued_at=now()
    FROM sent_to_queue q WHERE q.event_key='restock:' || r.id;
    RETURN NULL;
  END;
  $$;
  CREATE TRIGGER inventory_restock AFTER INSERT OR UPDATE OF on_hand,reserved ON commerce.inventory
    FOR EACH ROW EXECUTE FUNCTION commerce.queue_restock_sms();
  CREATE TRIGGER variant_restock AFTER UPDATE OF active,preorder ON commerce.variants
    FOR EACH ROW EXECUTE FUNCTION commerce.queue_restock_sms();
`);
exports.down = (pgm) => pgm.sql(`
  DROP TRIGGER variant_restock ON commerce.variants;
  DROP TRIGGER inventory_restock ON commerce.inventory;
  DROP FUNCTION commerce.queue_restock_sms();
  DROP TABLE commerce.restock_subscriptions;
`);
