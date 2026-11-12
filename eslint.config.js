// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Apply Expo's lint rules to catch common JavaScript, TypeScript, and React issues.
module.exports = defineConfig([
  expoConfig,
  {
    // Generated exports should not be linted as application source code.
    ignores: ['dist/*'],
  },
]);
