exports.up = pgm => pgm.sql(`
  CREATE TABLE commerce.ride_settings (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    singleton boolean NOT NULL DEFAULT true UNIQUE CHECK (singleton),
    revision integer NOT NULL DEFAULT 1,
    rules jsonb NOT NULL
  );
  INSERT INTO commerce.ride_settings(rules) VALUES
    ('{"startSpeed":18,"maxSpeed":36,"coinCount":2,"prizes":[[5,20000],[15,50000],[30,100000]]}');

  ALTER TABLE commerce.riders ADD COLUMN rules jsonb;
  UPDATE commerce.riders SET rules = (SELECT rules FROM commerce.ride_settings);
  ALTER TABLE commerce.riders ALTER COLUMN rules SET NOT NULL;
  CREATE INDEX riders_best_idx ON commerce.riders(best DESC, user_id);
`);

exports.down = pgm => pgm.sql(`
  DROP INDEX commerce.riders_best_idx;
  ALTER TABLE commerce.riders DROP COLUMN rules;
  DROP TABLE commerce.ride_settings;
`);
