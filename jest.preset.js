const nxPreset = require('@nx/jest/preset').default;

module.exports = {
  ...nxPreset,
  // Tests that start an in-memory MongoDB take several seconds on this machine.
  testTimeout: 30000,
};
