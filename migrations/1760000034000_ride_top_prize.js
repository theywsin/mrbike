// Preserve custom prize schedules and the rules already saved for active runs.
exports.up = pgm => pgm.sql(`
  UPDATE commerce.ride_settings
  SET rules = jsonb_set(rules, '{prizes,2,1}', '10000000'::jsonb), revision = revision + 1
  WHERE rules->'prizes' = '[[5,20000],[15,50000],[30,100000]]'::jsonb;
`);

exports.down = pgm => pgm.sql(`
  UPDATE commerce.ride_settings
  SET rules = jsonb_set(rules, '{prizes,2,1}', '100000'::jsonb), revision = revision + 1
  WHERE rules->'prizes' = '[[5,20000],[15,50000],[30,10000000]]'::jsonb;
`);
