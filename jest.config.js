/** @type {import('ts-jest').JestConfigWithTsJest} **/
module.exports = {
  testEnvironment: 'node',
  transform: {
    '^.+.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.test.json' }],
  },
  rootDir: './src',
  // No test suite exists yet (see #63). passWithNoTests keeps `npm test` green
  // in the meantime; once tests land, drop this and raise the thresholds
  // below to the template's 80% default.
  passWithNoTests: true,
  coverageThreshold: {
    global: {
      branches: 0,
      functions: 0,
      lines: 0,
      statements: 0,
    },
  },
  coverageDirectory: '../coverage',
};
