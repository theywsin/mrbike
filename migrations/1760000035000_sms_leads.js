exports.up = (pgm) => pgm.sql(`
  CREATE TABLE commerce.sms_leads (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    phone text UNIQUE NOT NULL CHECK(phone ~ '^[+]989[0-9]{9}$'),
    status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','confirmed','unsubscribed')),
    created_at timestamptz NOT NULL DEFAULT now()
  );
  CREATE INDEX sms_leads_date ON commerce.sms_leads(created_at DESC,id);
  CREATE VIEW commerce.newsletter_recipients AS
    SELECT l.id,l.phone FROM commerce.sms_leads l
    WHERE l.status='confirmed' AND NOT EXISTS (
      SELECT 1 FROM public."user" u JOIN commerce.sms_preferences p ON p.user_id=u.id
      WHERE u."phoneNumber"=l.phone AND u."phoneNumberVerified" AND NOT p.marketing
    );
`);

exports.down = (pgm) => pgm.sql("DROP VIEW commerce.newsletter_recipients; DROP TABLE commerce.sms_leads");
