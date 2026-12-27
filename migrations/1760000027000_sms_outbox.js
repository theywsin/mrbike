exports.up = (pgm) => pgm.sql(`
  CREATE TABLE commerce.sms_settings (
    id uuid PRIMARY KEY CHECK(id='00000000-0000-4000-8000-000000000003'),
    templates jsonb NOT NULL DEFAULT '{}',
    token_cipher text
  );
  INSERT INTO commerce.sms_settings(id) VALUES ('00000000-0000-4000-8000-000000000003');
  CREATE TABLE commerce.sms_preferences (
    user_id text PRIMARY KEY REFERENCES public."user"(id) ON DELETE CASCADE,
    reminders boolean NOT NULL DEFAULT false,
    marketing boolean NOT NULL DEFAULT false,
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE TABLE commerce.sms_outbox (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    event_key text UNIQUE NOT NULL,
    kind text NOT NULL CHECK(kind IN ('order','payment','stage','tracking','reminder','marketing','restock')),
    user_id text REFERENCES public."user"(id) ON DELETE SET NULL,
    phone text NOT NULL,
    arguments jsonb NOT NULL,
    status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','sending','accepted','review','cancelled')),
    provider_ref text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX sms_outbox_status_date ON commerce.sms_outbox(status,created_at,id);
`);
exports.down = (pgm) => pgm.sql("DROP TABLE commerce.sms_outbox,commerce.sms_preferences,commerce.sms_settings");
