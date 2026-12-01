/**
 * Tarea 4.3: cabeceras de privacidad y la misma página para inexistente y revocado.
 */
import { expect, test } from '@playwright/test';

import fixtures from '../fixtures.json' with { type: 'json' };

test('la ficha no es indexable ni cacheable', async ({ page }) => {
  const response = await page.goto(`/e/${fixtures.activeId}`);
  const headers = response?.headers() ?? {};

  expect(headers['x-robots-tag']).toContain('noindex');
  expect(headers['x-robots-tag']).toContain('nofollow');
  expect(headers['cache-control']).toContain('no-store');
  expect(headers['referrer-policy']).toBe('no-referrer');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('inexistente, revocado e inválido muestran la misma página genérica', async ({ page }) => {
  const visit = async (id: string) => {
    const response = await page.goto(`/e/${id}`);
    return {
      status: response?.status(),
      robots: response?.headers()['x-robots-tag'],
      text: await page.locator('main').innerText(),
    };
  };

  const missing = await visit(fixtures.missingId);
  const revoked = await visit(fixtures.revokedId);
  const invalid = await visit('no-es-un-id');

  expect(missing.status).toBe(404);
  expect(missing.text).toContain('Ficha no disponible');
  expect(missing.robots).toContain('noindex');
  expect(revoked).toEqual(missing);
  expect(invalid).toEqual(missing);
});

test('la página genérica no muestra ningún dato de una ficha', async ({ page }) => {
  await page.goto(`/e/${fixtures.revokedId}`);
  await expect(page.locator('main')).not.toContainText('Juan');
  await expect(page.locator('main')).not.toContainText('O+');
});
