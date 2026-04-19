const { getDefaultConfig } = require('expo/metro-config');
const config = getDefaultConfig(__dirname);

// ⬇️ temporary workaround for the "stream" / Node core‑module error
config.resolver.unstable_enablePackageExports = false;

// Enable console logs in production builds
config.transformer.minifierConfig = {
  keep_fnames: true,
  mangle: {
    keep_fnames: true,
  },
};

// Enable source maps for better debugging
config.transformer.enableBabelRCLookup = false;

module.exports = config;