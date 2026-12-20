exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE commerce.admin_audit (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_id text REFERENCES public."user"(id) ON DELETE SET NULL,
      entity text NOT NULL,
      entity_id uuid NOT NULL,
      action text NOT NULL,
      changes jsonb NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX admin_audit_entity_idx ON commerce.admin_audit(entity, entity_id, created_at DESC);
  `);
};
exports.down = (pgm) => pgm.sql("DROP TABLE commerce.admin_audit");
