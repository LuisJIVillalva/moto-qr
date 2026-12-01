/**
 * Tareas 4.1 y 4.2: la ficha se muestra con lo vital primero y botones para llamar.
 */
import { expect, test } from '@playwright/test';

import fixtures from '../fixtures.json' with { type: 'json' };

const cardUrl = `/e/${fixtures.activeId}`;

test('muestra la ficha pública de un id válido sin login', async ({ page }) => {
  const response = await page.goto(cardUrl);
  expect(response?.status()).toBe(200);

  await expect(page.getByRole('heading', { name: 'EMERGENCIA MÉDICA' })).toBeVisible();
  await expect(page.getByTestId('blood-type')).toHaveText('O+');
  await expect(page.getByTestId('allergies')).toHaveText('Penicilina, Látex');
  await expect(page.getByTestId('conditions')).toHaveText('Diabetes tipo 1');
  await expect(page.getByText('Juan Pérez')).toBeVisible();
  await expect(page.getByText('OSDE – Afiliado 123456')).toBeVisible();
});

test('los datos vitales aparecen antes que cualquier otro dato', async ({ page }) => {
  await page.goto(cardUrl);

  const top = async (testId: string) => {
    const box = await page.getByTestId(testId).boundingBox();
    if (!box) throw new Error(`${testId} no es visible`);
    return box.y;
  };

  const blood = await top('blood-type');
  const allergies = await top('allergies');
  const conditions = await top('conditions');
  const contacts = await top('contacts');
  const details = await top('details');

  expect(blood).toBeLessThan(allergies);
  expect(allergies).toBeLessThan(conditions);
  expect(conditions).toBeLessThan(contacts);
  expect(contacts).toBeLessThan(details);
  // El grupo sanguíneo se ve sin hacer scroll.
  expect(blood).toBeLessThan(page.viewportSize()?.height ?? 0);
});

test('ofrece un botón para llamar a cada contacto público', async ({ page }) => {
  await page.goto(cardUrl);

  const maria = page.getByRole('link', { name: /Llamar a María/ });
  await expect(maria).toHaveAttribute('href', 'tel:+5491155550000');
  await expect(page.getByRole('link', { name: /Llamar a Pedro/ })).toHaveAttribute(
    'href',
    'tel:+5491155551111',
  );
});

test('muestra la fecha de actualización y el descargo de responsabilidad', async ({ page }) => {
  await page.goto(cardUrl);

  await expect(page.getByTestId('updated-at')).toContainText('30 de noviembre de 2026');
  await expect(page.getByTestId('disclaimer')).toContainText(
    'No reemplaza la evaluación médica profesional',
  );
});
