import config from './jest.config.mjs';

/** @type {import('jest').Config} */
export default {
  ...config,
  testMatch: ['**/*.e2e-spec.ts'],
  collectCoverage: false,
  coverageThreshold: undefined,
};
