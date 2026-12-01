import { readRemoteConfig } from './config';

describe('readRemoteConfig', () => {
  const complete = {
    EXPO_PUBLIC_SUPABASE_URL: 'http://10.0.2.2:54321',
    EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon',
    EXPO_PUBLIC_CARD_BASE_URL: 'http://10.0.2.2:3000',
  };

  it('devuelve la configuración completa', () => {
    expect(readRemoteConfig(complete)).toEqual({
      supabaseUrl: 'http://10.0.2.2:54321',
      supabaseAnonKey: 'anon',
      cardBaseUrl: 'http://10.0.2.2:3000',
    });
  });

  it.each(Object.keys(complete))('sin %s devuelve null (la app funciona sin publicar)', (key) => {
    expect(readRemoteConfig({ ...complete, [key]: '' })).toBeNull();
  });
});
