/**
 * Tarea 4.4: accesibilidad WCAG 2.1 AA y datos vitales visibles en < 2 s con 3G.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import fixtures from '../fixtures.json' with { type: 'json' };

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

for (const [name, path] of [
  ['ficha', `/e/${fixtures.activeId}`],
  ['ficha con foto', `/e/${fixtures.photoId}`],
  ['ficha no disponible', `/e/${fixtures.missingId}`],
] as const) {
  for (const colorScheme of ['light', 'dark'] as const) {
    // El tema es oscuro fijo: se audita también con el celular en tema claro.
    test(`${name} cumple WCAG 2.1 AA (celular en tema ${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
      expect(results.violations).toEqual([]);
    });
  }
}

test('los datos vitales se ven en menos de 2 s con una red 3G', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'La simulación de red usa el protocolo de Chrome');

  // Perfil "Regular 3G" de Chrome DevTools: 750 kb/s de bajada, 250 kb/s de subida, 100 ms.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 100,
    downloadThroughput: (750 * 1024) / 8,
    uploadThroughput: (250 * 1024) / 8,
  });

  const start = Date.now();
  await page.goto(`/e/${fixtures.activeId}`, { waitUntil: 'commit' });
  await expect(page.getByTestId('blood-type')).toBeVisible();
  await expect(page.getByTestId('allergies')).toBeVisible();
  const elapsed = Date.now() - start;

  expect(elapsed).toBeLessThan(2_000);
});

test('el tema es oscuro aunque el celular esté en tema claro', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(`/e/${fixtures.activeId}`);
  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(background).toBe('rgb(11, 11, 14)');
});
