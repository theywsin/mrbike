exports.up = (pgm) => pgm.sql(`
  CREATE TABLE commerce.operations_settings (
    id uuid PRIMARY KEY CHECK (id='00000000-0000-4000-8000-000000000002'),
    checkout jsonb NOT NULL DEFAULT '{}',
    sender jsonb NOT NULL DEFAULT '{}'
  );
  INSERT INTO commerce.operations_settings(id) VALUES ('00000000-0000-4000-8000-000000000002');
`);

exports.down = (pgm) => pgm.sql("DROP TABLE commerce.operations_settings");
