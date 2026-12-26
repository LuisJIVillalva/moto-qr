/**
 * Flujos de pregenerated-qr-pwa:
 * - Inicio (/), activación desde QR sin activar (/e/[id]), enlace discreto del titular,
 *   acceso protegido a /mi-ficha y /admin, PWA (manifest, íconos, SW y /offline sin cachear fichas).
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import fixtures from '../fixtures.json' with { type: 'json' };

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test('la página de inicio explica la activación, enlaza a /mi-ficha y cumple WCAG 2.1 AA', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /ir a mi ficha/i })).toHaveAttribute(
    'href',
    '/mi-ficha',
  );
  const results = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  expect(results.violations).toEqual([]);
});

test('un QR sin activar muestra la pantalla de activación con Google Login y noindex/no-store', async ({
  page,
}) => {
  const response = await page.goto(`/e/${fixtures.unclaimedId}`);
  expect(response?.status()).toBe(200);
  expect(response?.headers()['x-robots-tag']).toContain('noindex');
  expect(response?.headers()['cache-control']).toContain('no-store');

  await expect(page.getByTestId('unclaimed-activation')).toBeVisible();
  await expect(page.getByTestId('google-signin-button')).toBeVisible();

  const results = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
  expect(results.violations).toEqual([]);
});

test('la ficha activa incluye el enlace discreto al pie hacia /mi-ficha', async ({ page }) => {
  await page.goto(`/e/${fixtures.activeId}`);
  const editLink = page.getByTestId('owner-edit-link');
  await expect(editLink).toBeVisible();
  await editLink.click();
  await expect(page).toHaveURL(/\/mi-ficha$/);
  await expect(page.getByTestId('my-card-login')).toBeVisible();
});

test('/mi-ficha y /admin sin sesión piden Google Login, tienen noindex/no-store y 401 en API', async ({
  page,
  request,
}) => {
  for (const path of ['/mi-ficha', '/admin']) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    expect(res?.headers()['x-robots-tag']).toContain('noindex');
    expect(res?.headers()['cache-control']).toContain('no-store');
    await expect(page.getByTestId('google-signin-button')).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
    expect(results.violations).toEqual([]);
  }

  const apiList = await request.get('/api/admin/batches');
  expect(apiList.status()).toBe(401);
  const apiCreate = await request.post('/api/admin/batches', {
    data: { batch: 'lote-intruso', count: 5 },
  });
  expect(apiCreate.status()).toBe(401);
});

test('la PWA expone manifest válido, íconos 200, service worker y /offline sin cachear fichas', async ({
  page,
  request,
  context,
}) => {
  const manifestRes = await request.get('/manifest.webmanifest');
  expect(manifestRes.status()).toBe(200);
  const manifest = (await manifestRes.json()) as {
    short_name: string;
    display: string;
    icons: { src: string }[];
  };
  expect(manifest.short_name).toBe('MotoQR');
  expect(manifest.display).toBe('standalone');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

  for (const asset of [
    '/icons/icon-192.png',
    '/icons/icon-512.png',
    '/icons/icon-512-maskable.png',
    '/icons/apple-touch-icon.png',
    '/sw.js',
    '/offline',
  ]) {
    const res = await request.get(asset);
    expect(res.status(), `Asset ${asset} debería responder 200`).toBe(200);
  }

  // Visitar la ficha y esperar a que el SW esté activo.
  await page.goto(`/e/${fixtures.activeId}`);
  const swReady = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    await navigator.serviceWorker.ready;
    return true;
  });
  expect(swReady).toBe(true);

  // Confirmar que ninguna ficha médica fue guardada en Cache Storage.
  const cachedUrls = await page.evaluate(async () => {
    const names = await caches.keys();
    const urls: string[] = [];
    for (const name of names) {
      const cache = await caches.open(name);
      const keys = await cache.keys();
      urls.push(...keys.map((req) => new URL(req.url).pathname));
    }
    return urls;
  });
  expect(cachedUrls).toContain('/offline');
  expect(cachedUrls.some((u) => u.startsWith('/e/'))).toBe(false);

  // Sin red, al navegar muestra /offline.
  await context.setOffline(true);
  await page.goto('/mi-ficha');
  await expect(page.getByTestId('offline-page')).toBeVisible();
  await context.setOffline(false);
});
