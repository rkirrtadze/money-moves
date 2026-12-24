const fs = require('node:fs');
const { IOSConfig } = require('expo/config-plugins');

/** Puts SaveSmsIntent.swift into the app target: Xcode finds App Intents there without extra setup. */
module.exports = (config) =>
  IOSConfig.XcodeProjectFile.withBuildSourceFile(config, {
    filePath: 'SaveSmsIntent.swift',
    contents: fs.readFileSync(require.resolve('./SaveSmsIntent.swift'), 'utf8'),
    overwrite: true,
  });
