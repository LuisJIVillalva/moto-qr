import { defineConfig, devices } from '@playwright/test';

const PORT = 3100;
const API_PORT = 54400;
const isCI = Boolean(process.env.CI);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${String(PORT)}`,
    trace: 'retain-on-failure',
  },
  // La ficha se abre casi siempre desde el celular de quien escanea.
  projects: [{ name: 'mobile-chrome', use: { ...devices['Pixel 7'] } }],
  webServer: [
    {
      command: 'node tests/mock-card-api.mjs',
      url: `http://127.0.0.1:${String(API_PORT)}/health`,
      env: { PORT: String(API_PORT) },
      reuseExistingServer: !isCI,
    },
    {
      // Build de producción: las mediciones de rendimiento tienen que ser realistas.
      command: `pnpm build && pnpm exec next start -p ${String(PORT)}`,
      url: `http://127.0.0.1:${String(PORT)}`,
      env: { CARD_API_URL: `http://127.0.0.1:${String(API_PORT)}`, NEXT_TELEMETRY_DISABLED: '1' },
      timeout: 240_000,
      reuseExistingServer: !isCI,
    },
  ],
});
