exports.up = (pgm) => {
  pgm.createSchema("commerce");
};

exports.down = (pgm) => {
  pgm.dropSchema("commerce");
};
