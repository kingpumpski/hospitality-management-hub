// The server-only package is a Next.js build-time boundary marker.
// Isolated Node integration tests run compiled server modules outside Next.js;
// the production build separately verifies the real boundary package.
module.exports = {};
