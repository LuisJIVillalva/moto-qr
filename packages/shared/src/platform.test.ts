import { createTextEncoder, getCrypto } from './platform';

describe('platform', () => {
  it('crea un TextEncoder que cuenta bytes UTF-8', () => {
    expect(createTextEncoder().encode('ñ')).toHaveLength(2);
  });

  it('expone crypto.getRandomValues de la plataforma', () => {
    expect(getCrypto()?.getRandomValues(new Uint8Array(4))).toHaveLength(4);
  });

  it('falla de forma explícita si no hay TextEncoder', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'TextEncoder');
    Object.defineProperty(globalThis, 'TextEncoder', { value: undefined, configurable: true });
    try {
      expect(() => createTextEncoder()).toThrow(/TextEncoder/);
    } finally {
      if (original) Object.defineProperty(globalThis, 'TextEncoder', original);
    }
  });
});
