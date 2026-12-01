/**
 * Cambio add-profile-photo-and-sport-theme, tarea 5.1: foto en la ficha pública.
 */
import { expect, test } from '@playwright/test';

import fixtures from '../fixtures.json' with { type: 'json' };

test('con foto pública la muestra junto al encabezado, con texto alternativo', async ({ page }) => {
  await page.goto(`/e/${fixtures.photoId}`);
  const photo = page.getByTestId('photo');

  await expect(photo).toBeVisible();
  await expect(photo).toHaveAttribute('alt', 'Foto del titular de la ficha');
  // La imagen cargó de verdad (no es un ícono roto).
  expect(await photo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
});

test('sin foto pública no hay imagen', async ({ page }) => {
  await page.goto(`/e/${fixtures.activeId}`);
  await expect(page.getByTestId('photo')).toHaveCount(0);
});

test('la ruta de la foto es privada y no cacheable', async ({ request }) => {
  const response = await request.get(`/e/${fixtures.photoId}/foto`);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('image/jpeg');
  expect(response.headers()['cache-control']).toContain('no-store');
  expect(response.headers()['x-robots-tag']).toContain('noindex');
});

test('foto privada, inexistente o id inválido responden igual', async ({ request }) => {
  const statuses = await Promise.all(
    [fixtures.activeId, fixtures.missingId, 'no-es-un-id'].map(async (id) => {
      const response = await request.get(`/e/${id}/foto`);
      return { status: response.status(), body: await response.text() };
    }),
  );
  expect(statuses[0]?.status).toBe(404);
  expect(statuses[1]).toEqual(statuses[0]);
  expect(statuses[2]).toEqual(statuses[0]);
});
