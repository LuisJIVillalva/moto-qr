/** @type {import('jest').Config} */
module.exports = {
  preset: 'jest-expo',
  // El primer render de React Native en frío puede tardar varios segundos.
  testTimeout: 15_000,
  // Con pnpm los paquetes viven en node_modules/.pnpm: también hay que transformarlos.
  transformIgnorePatterns: [
    'node_modules/(?!(?:\\.pnpm/[^/]+/node_modules/)?((jest-)?react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|expo-modules-core|react-navigation|@react-navigation/.*))',
  ],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
};
