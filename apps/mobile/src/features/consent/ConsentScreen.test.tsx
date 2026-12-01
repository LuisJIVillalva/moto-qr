import { emergencyProfileSchema } from '@moto-qr/shared';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useAppState } from '@/state/app-state';
import { createTestStorage, renderWithState } from '@/test-utils';

import { ConsentScreen } from './ConsentScreen';

describe('ConsentScreen', () => {
  it('muestra el aviso de privacidad y el descargo de responsabilidad', async () => {
    await render(<ConsentScreen onAccept={jest.fn()} />);

    expect(screen.getByText('Tu privacidad')).toBeVisible();
    expect(screen.getByText(/no reemplaza la atención médica profesional/)).toBeVisible();
    expect(screen.getByText(/El texto impreso en el QR no se puede revocar/)).toBeVisible();
  });

  it('al aceptar llama a onAccept', async () => {
    const onAccept = jest.fn();
    await render(<ConsentScreen onAccept={onAccept} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Acepto' }));
    expect(onAccept).toHaveBeenCalledTimes(1);
  });

  it('al rechazar no acepta, informa que no se guardan datos y permite volver a leer', async () => {
    const onAccept = jest.fn();
    await render(<ConsentScreen onAccept={onAccept} />);

    await fireEvent.press(screen.getByRole('button', { name: 'No acepto' }));
    expect(onAccept).not.toHaveBeenCalled();
    expect(screen.getByText('No guardamos ningún dato')).toBeVisible();

    await fireEvent.press(screen.getByRole('button', { name: 'Volver a leer el aviso' }));
    expect(screen.getByText('Tu privacidad')).toBeVisible();
  });
});

describe('consentimiento en el estado de la app', () => {
  const profile = emergencyProfileSchema.parse({ displayName: 'Ana', bloodType: 'A-' });

  function Probe() {
    const state = useAppState();
    return (
      <>
        <Text testID="status">{state.status}</Text>
        <Text testID="consent">{state.consent ? 'sí' : 'no'}</Text>
        <ConsentScreen onAccept={state.acceptConsent} />
      </>
    );
  }

  it('sin consentimiento no se puede guardar la ficha', async () => {
    let state: ReturnType<typeof useAppState> | undefined;
    function Capture() {
      state = useAppState();
      return null;
    }
    const { storage, db } = createTestStorage();
    await renderWithState(<Capture />, storage);
    await waitFor(() => {
      expect(state?.status).toBe('ready');
    });

    await expect(state?.saveProfile(profile)).rejects.toThrow(/consentimiento/);
    expect(db.rows.has('profile')).toBe(false);
  });

  it('aceptar guarda el consentimiento y habilita la carga', async () => {
    const { storage, db } = createTestStorage();
    await renderWithState(<Probe />, storage);
    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('ready');
    });

    await fireEvent.press(screen.getByRole('button', { name: 'Acepto' }));

    await waitFor(() => {
      expect(screen.getByTestId('consent')).toHaveTextContent('sí');
    });
    expect(db.rows.has('consent')).toBe(true);
  });

  it('un usuario que aceptó la versión 1 del aviso (sin la foto) vuelve a verlo', async () => {
    const { storage } = createTestStorage();
    await storage.saveConsent({ version: 1, acceptedAt: '2026-11-30T10:00:00Z' });
    await renderWithState(<Probe />, storage);

    await waitFor(() => {
      expect(screen.getByTestId('status')).toHaveTextContent('ready');
    });
    expect(screen.getByTestId('consent')).toHaveTextContent('no');
    expect(screen.getByText(/Podés agregar una foto. Es privada/)).toBeVisible();
  });
});
