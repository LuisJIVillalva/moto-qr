const swc = [
  '@swc/jest',
  { jsc: { parser: { syntax: 'typescript' } }, module: { type: 'commonjs' } },
];

/** Tests de integración: requieren `pnpm --filter @moto-qr/backend db:start`. */
/** @type {import('jest').Config} */
export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests/integration'],
  transform: { '^.+\\.ts$': swc },
  testTimeout: 30_000,
};
