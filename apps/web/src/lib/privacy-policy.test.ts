import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  buildPrivacySections,
  getMissingControllerFields,
  isPrivacyDraft,
  PRIVACY_CONTROLLER,
  PRIVACY_REVIEWED,
  PRIVACY_UPDATED_AT,
  REQUIRED_SECTION_IDS,
} from './privacy-policy.ts';

await describe('privacy-policy', async () => {
  await it('incluye todas las secciones exigidas por la spec y la Ley 25.326', () => {
    const sections = buildPrivacySections();
    const ids = sections.map((section) => section.id);

    assert.deepEqual(ids, [...REQUIRED_SECTION_IDS]);
    for (const section of sections) {
      assert.ok(section.title.length > 0, `Falta título en ${section.id}`);
      assert.ok(section.paragraphs.length > 0, `Faltan párrafos en ${section.id}`);
    }
    assert.match(PRIVACY_UPDATED_AT, /^\d{4}-\d{2}-\d{2}$/);
  });

  await it('menciona email de Google, Supabase en Brasil, Vercel, hash de IP, /mi-ficha y AAIP', () => {
    const fullText = buildPrivacySections()
      .flatMap((section) => [section.title, ...section.paragraphs, ...(section.bullets ?? [])])
      .join(' ');

    assert.match(fullText, /Google/i);
    assert.match(fullText, /Supabase/i);
    assert.match(fullText, /Brasil/i);
    assert.match(fullText, /Vercel/i);
    assert.match(fullText, /hash.*IP/i);
    assert.match(fullText, /\/mi-ficha/);
    assert.match(fullText, /Borrar todos mis datos/i);
    assert.match(fullText, /AAIP/);
    assert.match(fullText, /25\.326/);
  });

  await it('tiene completos los datos del responsable y se marca como borrador hasta la revisión legal', () => {
    assert.equal(PRIVACY_REVIEWED, false);
    assert.deepEqual(getMissingControllerFields(PRIVACY_CONTROLLER), []);
    assert.equal(isPrivacyDraft(PRIVACY_CONTROLLER, false), true);
    assert.equal(isPrivacyDraft(PRIVACY_CONTROLLER, true), false);

    const emptyController = { name: '', email: '', city: '' };
    assert.deepEqual(getMissingControllerFields(emptyController), ['name', 'email', 'city']);
    assert.equal(isPrivacyDraft(emptyController, true), true);
    assert.equal(isPrivacyDraft({ name: 'MotoQR', email: '', city: 'Corrientes' }, true), true);
  });

  await it('interpola los datos del responsable cuando están completos', () => {
    const sections = buildPrivacySections({
      name: 'Luis Villalva',
      email: 'contacto@motoqr.example',
      city: 'Rosario',
    });
    const responsable = sections.find((section) => section.id === 'responsable');
    assert.ok(responsable);
    const text = responsable.paragraphs.join(' ');
    assert.match(text, /Luis Villalva/);
    assert.match(text, /contacto@motoqr\.example/);
    assert.match(text, /Rosario/);
  });
});
