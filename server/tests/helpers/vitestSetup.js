const { vi } = require('vitest');

// Expose Jest-compatible mocking helpers globally for CommonJS test suites
globalThis.jest = vi;
