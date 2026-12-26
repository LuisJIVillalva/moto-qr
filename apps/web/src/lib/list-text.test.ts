import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseListText } from './list-text.ts';

await describe('parseListText', async () => {
  await it('separa por comas y saltos de línea, sin ítems vacíos', () => {
    assert.deepEqual(parseListText('Penicilina, Látex,\n Ibuprofeno ,'), [
      'Penicilina',
      'Látex',
      'Ibuprofeno',
    ]);
    assert.deepEqual(parseListText('  '), []);
  });

  await it('conserva la coma decimal de una dosis, también al volver a editar', () => {
    const items = ['Clonazepam 0,5 mg', 'Enalapril 10', 'Insulina 1,25 ml'];
    assert.deepEqual(parseListText(items.join(', ')), items);
  });
});
