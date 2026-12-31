const preset = require('jest-expo/ios/jest-preset');

// ტესტი იმავე კოდს უშვებს, რასაც ტელეფონი: React Compiler აქაც ჩართულია (app.json → experiments)
const compiled = ([files, transform]) =>
  [files, Array.isArray(transform) ? [transform[0], { ...transform[1], caller: { ...transform[1].caller, supportsReactCompiler: true } }] : transform];

module.exports = {
  ...preset,
  transform: Object.fromEntries(Object.entries(preset.transform).map(compiled)),
  testTimeout: 30000,
  testMatch: ['<rootDir>/tests/ui/*.test.{ts,tsx}'],
  setupFiles: [...(preset.setupFiles ?? []), '<rootDir>/tests/ui/setup.ts', 'react-native-gesture-handler/jestSetup.js'],
  resolver: 'react-native-reanimated/jest/resolver.js',
};
