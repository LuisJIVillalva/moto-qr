const swc = [
  '@swc/jest',
  { jsc: { parser: { syntax: 'typescript' } }, module: { type: 'commonjs' } },
];

/** Tests unitarios: no necesitan el stack de Supabase. */
/** @type {import('jest').Config} */
export default {
  testEnvironment: 'node',
  roots: ['<rootDir>/supabase/functions'],
  transform: { '^.+\\.ts$': swc },
};
