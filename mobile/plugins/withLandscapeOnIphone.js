const { withInfoPlist } = require('expo/config-plugins');

// The full-screen singing page turns sideways. An iPhone only allows that if the
// app lists landscape here; app/_layout.tsx keeps every other screen upright.
module.exports = (config) =>
  withInfoPlist(config, (mod) => {
    mod.modResults.UISupportedInterfaceOrientations = [
      'UIInterfaceOrientationPortrait',
      'UIInterfaceOrientationLandscapeLeft',
      'UIInterfaceOrientationLandscapeRight',
    ];
    return mod;
  });
