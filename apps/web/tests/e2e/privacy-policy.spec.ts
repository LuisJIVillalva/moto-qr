/**
 * Tareas 2.1, 2.2 y 2.3 (add-privacy-policy):
 * página estática /privacidad, enlaces desde fichas y cabeceras diferenciadas.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import fixtures from '../fixtures.json' with { type: 'json' };

const WCAG_AA = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

test('/privacidad muestra todas las secciones, fecha, borrador, sin cookies y WCAG 2.1 AA', async ({
  page,
}) => {
  const response = await page.goto('/privacidad');
  expect(response?.status()).toBe(200);

  const headers = response?.headers() ?? {};
  expect(headers['set-cookie']).toBeUndefined();
  expect(await page.context().cookies()).toEqual([]);

  await expect(
    page.getByRole('heading', { level: 1, name: /política de privacidad/i }),
  ).toBeVisible();
  await expect(page.getByTestId('policy-updated-at')).toContainText(/\d{2}\/\d{2}\/\d{4}/);
  await expect(page.getByTestId('draft-notice')).toBeVisible();

  for (const id of [
    'responsable',
    'datos',
    'finalidad',
    'transferencia',
    'conservacion',
    'derechos',
    'autoridad',
  ]) {
    await expect(page.getByTestId(`section-${id}`)).toBeVisible();
  }

  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    const results = await new AxeBuilder({ page }).withTags(WCAG_AA).analyze();
    expect(results.violations).toEqual([]);
  }
});

test('/privacidad es indexable y cacheable sin afectar noindex/no-store de /e/*', async ({
  page,
}) => {
  const policyRes = await page.goto('/privacidad');
  const policyHeaders = policyRes?.headers() ?? {};

  expect(policyHeaders['x-robots-tag']).toBeUndefined();
  expect(policyHeaders['cache-control']).toContain('public');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /index/);
  await expect(page.locator('meta[name="robots"]')).not.toHaveAttribute('content', /noindex/);

  const cardRes = await page.goto(`/e/${fixtures.activeId}`);
  const cardHeaders = cardRes?.headers() ?? {};
  expect(cardHeaders['x-robots-tag']).toContain('noindex');
  expect(cardHeaders['cache-control']).toContain('no-store');
});

test('el pie de una ficha activa enlaza a /privacidad', async ({ page }) => {
  await page.goto(`/e/${fixtures.activeId}`);
  const link = page.locator('footer').getByRole('link', { name: /política de privacidad/i });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/privacidad$/);
  await expect(
    page.getByRole('heading', { level: 1, name: /política de privacidad/i }),
  ).toBeVisible();
});

test('la página de ficha no disponible enlaza a /privacidad', async ({ page }) => {
  await page.goto(`/e/${fixtures.missingId}`);
  const link = page.locator('footer').getByRole('link', { name: /política de privacidad/i });
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/\/privacidad$/);
  await expect(
    page.getByRole('heading', { level: 1, name: /política de privacidad/i }),
  ).toBeVisible();
});
