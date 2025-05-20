/** @type {import('ts-jest').JestConfigWithTsJest} */
export default {
  testEnvironment: 'node',
  transform: {
    '^.+\\.(t|j)sx?$': ['ts-jest', { useESM: true }],
  },
  rootDir: './src',
  coverageThreshold: {
    global: {
      branches: 0,
      functions: 0,
      lines: 0,
      statements: 0,
    },
  },
  transformIgnorePatterns: ['node_modules/(?!@octokit)'],
  extensionsToTreatAsEsm: ['.ts'],
  moduleNameMapper: {
    '^(.+)\\.jsx?$': '$1',
  },
  coverageDirectory: '../coverage',
};
