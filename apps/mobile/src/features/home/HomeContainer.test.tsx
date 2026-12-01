import { CONSENT_VERSION } from '@/storage/app-storage';
import type * as ReactNative from 'react-native';
import { emergencyProfileSchema, type EmergencyProfile } from '@moto-qr/shared';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import * as Sharing from 'expo-sharing';

import type { CardApi } from '@/features/publication/publisher';
import { useAppState } from '@/state/app-state';
import { createTestStorage, renderWithState } from '@/test-utils';

import { HomeContainer } from './HomeContainer';

jest.mock('react-native-qrcode-svg', () => {
  const { Text } = jest.requireActual<typeof ReactNative>('react-native');
  return {
    __esModule: true,
    default: ({ value }: { value: string }) => <Text testID="qr-value">{value}</Text>,
  };
});
jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(() => Promise.resolve('file:///tmp/qr.png')),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(() => Promise.resolve()) }));

const config = {
  supabaseUrl: 'http://localhost:54321',
  supabaseAnonKey: 'anon',
  cardBaseUrl: 'https://mqr.ar',
};

const profile = emergencyProfileSchema.parse({
  displayName: 'Juan',
  bloodType: 'O+',
  allergies: ['Penicilina'],
  contacts: [{ name: 'María', phone: '+5491155550000' }],
});

const setup = async ({ online = true }: { online?: boolean } = {}) => {
  const { db, storage } = createTestStorage();
  await storage.saveConsent({ version: CONSENT_VERSION, acceptedAt: '2026-11-30T10:00:00Z' });
  await storage.saveProfile(profile);

  let isOnline = online;
  let reconnect: (() => void) | undefined;
  const api = {
    publish: jest.fn<Promise<void>, Parameters<CardApi['publish']>>(() =>
      isOnline ? Promise.resolve() : Promise.reject(new Error('offline')),
    ),
    rotate: jest.fn<Promise<void>, Parameters<CardApi['rotate']>>(() => Promise.resolve()),
    uploadPhoto: jest.fn<Promise<void>, [string]>(() => Promise.resolve()),
    deletePhoto: jest.fn<Promise<void>, []>(() => Promise.resolve()),
    deleteAll: jest.fn<Promise<void>, []>(() => Promise.resolve()),
  };
  const onDeleted = jest.fn();
  let state: ReturnType<typeof useAppState> | undefined;
  function Capture() {
    state = useAppState();
    return null;
  }

  await renderWithState(
    <>
      <Capture />
      <HomeContainer
        config={config}
        createApi={() => api}
        onReconnect={(callback) => {
          reconnect = callback;
          return () => undefined;
        }}
        onEditProfile={jest.fn()}
        onEditVisibility={jest.fn()}
        onDeleted={onDeleted}
      />
    </>,
    storage,
  );
  await screen.findAllByTestId('qr-value');

  return {
    db,
    api,
    onDeleted,
    goOnline: async () => {
      isOnline = true;
      await act(async () => {
        reconnect?.();
        await Promise.resolve();
      });
    },
    saveProfile: async (value: EmergencyProfile) => {
      await act(async () => {
        await state?.saveProfile(value);
      });
    },
  };
};

const qrText = () => screen.getAllByTestId('qr-value')[0]?.props.children as string;

afterEach(() => {
  jest.restoreAllMocks();
});

describe('HomeContainer', () => {
  it('publica la ficha y muestra el QR con el link a la ficha web', async () => {
    const { api } = await setup();

    await waitFor(() => {
      expect(api.publish).toHaveBeenCalledTimes(1);
    });
    const cardId = api.publish.mock.calls[0]?.[0];
    // El QR lleva solo el link; los datos vitales se muestran (e imprimen) como texto.
    expect(qrText()).toBe(`https://mqr.ar/e/${cardId ?? ''}`);
    expect(screen.getAllByText('Sangre: O+').length).toBeGreaterThan(0);
    expect(await screen.findByText('Ficha publicada y al día.')).toBeVisible();
  });

  it('sin conexión muestra el QR igual y publica al volver la conexión', async () => {
    const { api, goOnline } = await setup({ online: false });

    expect(await screen.findByText(/Sin conexión: la ficha se publicará/)).toBeVisible();
    expect(qrText()).toMatch(/^https:\/\/mqr\.ar\/e\/[0-9A-Za-z]{22}$/);

    await goOnline();
    await waitFor(() => {
      expect(screen.getByText('Ficha publicada y al día.')).toBeVisible();
    });
    expect(api.publish).toHaveBeenCalledTimes(2);
  });

  it('exportar para imprimir comparte un PNG y luego avisa si cambian los datos vitales', async () => {
    const { saveProfile } = await setup();
    await screen.findByText('Ficha publicada y al día.');

    await fireEvent.press(screen.getByRole('button', { name: 'Exportar para imprimir' }));
    await waitFor(() => {
      expect(Sharing.shareAsync).toHaveBeenCalledWith(
        'file:///tmp/qr.png',
        expect.objectContaining({ mimeType: 'image/png' }),
      );
    });
    expect(screen.queryByText(/el sticker impreso quedó desactualizado/)).toBeNull();

    await saveProfile({ ...profile, allergies: ['Penicilina', 'Látex'] });
    expect(await screen.findByText(/el sticker impreso quedó desactualizado/)).toBeVisible();
    expect(screen.getAllByText('Alergias: Penicilina, Látex').length).toBeGreaterThan(0);
  });

  it('borrar todos los datos, tras confirmar, borra en el servidor y en el celular', async () => {
    const { api, db, onDeleted } = await setup();
    await screen.findByText('Ficha publicada y al día.');
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, buttons) => {
      buttons?.find((b) => b.text === 'Borrar todo')?.onPress?.();
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Borrar todos mis datos' }));

    await waitFor(() => {
      expect(onDeleted).toHaveBeenCalled();
    });
    expect(api.deleteAll).toHaveBeenCalledTimes(1);
    expect(db.rows.size).toBe(0);
  });
});
