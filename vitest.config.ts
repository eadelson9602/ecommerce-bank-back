import { defineConfig } from 'vitest/config';

const coverageMinimum = 81;

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.spec.ts'],
    exclude: ['test/**', 'node_modules/**', 'dist/**'],
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['src/**/*.ts'],
      exclude: ['src/**/*.spec.ts', 'src/main.ts', 'src/prisma/contract.d.ts'],
      thresholds: {
        lines: coverageMinimum,
        statements: coverageMinimum,
        functions: coverageMinimum,
        branches: coverageMinimum,
      },
    },
  },
});
