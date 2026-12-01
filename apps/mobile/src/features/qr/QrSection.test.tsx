import type * as ReactNative from 'react-native';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';

import { QrSection } from './QrSection';

jest.mock('react-native-qrcode-svg', () => {
  const { Text } = jest.requireActual<typeof ReactNative>('react-native');
  return {
    __esModule: true,
    default: ({ value, ecl }: { value: string; ecl: string }) => (
      <Text testID="qr-value" accessibilityHint={ecl}>
        {value}
      </Text>
    ),
  };
});

const content = {
  url: 'https://mqr.ar/e/X',
  summaryLines: ['Sangre: O+', 'Alergias: Penicilina'],
  truncated: false,
  printSignature: 'https://mqr.ar/e/X\nSangre: O+\nAlergias: Penicilina',
};

const props = (overrides: Partial<Parameters<typeof QrSection>[0]> = {}) => ({
  content,
  status: 'published' as const,
  reprintNeeded: false,
  onRegenerate: jest.fn(() => Promise.resolve()),
  onExportPrint: jest.fn(() => Promise.resolve()),
  onExportWallpaper: jest.fn(() => Promise.resolve()),
  ...overrides,
});

/** Simula que el usuario elige el botón con ese texto en el diálogo nativo. */
const answerAlertWith = (label: string) =>
  jest.spyOn(Alert, 'alert').mockImplementation((_title, _message, buttons) => {
    buttons?.find((button) => button.text === label)?.onPress?.();
  });

afterEach(() => {
  jest.restoreAllMocks();
});

describe('QrSection', () => {
  it('muestra un QR con solo el link y corrección de errores nivel Q', async () => {
    await render(<QrSection {...props()} />);
    // El valor del QR es exactamente la URL: lo abre la cámara de cualquier celular.
    expect(screen.getByTestId('qr-value').props.children).toBe('https://mqr.ar/e/X');
    expect(screen.getByTestId('qr-value')).toHaveProp('accessibilityHint', 'Q');
    expect(screen.getByText('Ficha publicada y al día.')).toBeVisible();
  });

  it('muestra debajo los datos vitales que se imprimen junto al QR', async () => {
    await render(<QrSection {...props()} />);
    expect(screen.getByText('Se imprime junto al QR (se lee sin internet):')).toBeVisible();
    expect(screen.getByText('Sangre: O+')).toBeVisible();
    expect(screen.getByText('Alergias: Penicilina')).toBeVisible();
  });

  it('avisa que conviene reimprimir cuando el sticker quedó desactualizado', async () => {
    await render(<QrSection {...props({ reprintNeeded: true })} />);
    expect(screen.getByText(/el sticker impreso quedó desactualizado/)).toBeVisible();
  });

  it('informa cuando la publicación está pendiente por falta de conexión', async () => {
    await render(<QrSection {...props({ status: 'pending' })} />);
    expect(screen.getByText(/Sin conexión: la ficha se publicará/)).toBeVisible();
  });

  it('regenera el QR solo después de confirmar', async () => {
    const onRegenerate = jest.fn(() => Promise.resolve());
    answerAlertWith('Regenerar');
    await render(<QrSection {...props({ onRegenerate })} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Regenerar QR' }));
    await waitFor(() => {
      expect(onRegenerate).toHaveBeenCalledTimes(1);
    });
  });

  it('no regenera si el usuario cancela', async () => {
    const onRegenerate = jest.fn(() => Promise.resolve());
    answerAlertWith('Cancelar');
    await render(<QrSection {...props({ onRegenerate })} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Regenerar QR' }));
    expect(onRegenerate).not.toHaveBeenCalled();
  });

  it('si no hay conexión al regenerar, lo informa', async () => {
    const alert = answerAlertWith('Regenerar');
    await render(
      <QrSection {...props({ onRegenerate: () => Promise.reject(new Error('offline')) })} />,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Regenerar QR' }));
    await waitFor(() => {
      expect(alert).toHaveBeenCalledWith(
        'No se pudo regenerar',
        expect.stringContaining('conexión'),
      );
    });
  });

  it('abre la ficha web en el navegador', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<QrSection {...props()} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver mi ficha web' }));
    expect(openURL).toHaveBeenCalledWith('https://mqr.ar/e/X');
  });
});
