/**
 * Spec emergency-qr: la foto nunca se imprime. Spec visual-identity: el sticker sigue
 * siendo blanco con QR negro aunque la app sea oscura.
 */
import { render, screen } from '@testing-library/react-native';
import type * as ReactNative from 'react-native';

import { PrintableQr, WallpaperQr } from './export';

jest.mock('react-native-qrcode-svg', () => {
  const { Text: MockText } = jest.requireActual<typeof ReactNative>('react-native');
  return {
    __esModule: true,
    default: ({ value, color }: { value: string; color?: string }) => (
      <MockText testID="qr" accessibilityHint={color ?? 'black'}>
        {value}
      </MockText>
    ),
  };
});

const props = {
  url: 'https://mqr.ar/e/X',
  lines: ['Sangre: O+', 'Alergias: Penicilina'],
  title: 'EMERGENCIA MÉDICA – escanear',
};

describe('exportación del sticker', () => {
  it.each([
    ['sticker para imprimir', PrintableQr],
    ['fondo de pantalla', WallpaperQr],
  ])(
    '%s: tiene título, QR y datos vitales, y ninguna imagen (sin foto)',
    async (_name, Component) => {
      await render(<Component {...props} />);
      expect(screen.getByText(props.title)).toBeVisible();
      expect(screen.getByTestId('qr')).toHaveTextContent(props.url);
      expect(screen.getByText('Sangre: O+')).toBeVisible();
      // Ningún elemento de imagen en el árbol: la foto no se exporta.
      expect(JSON.stringify(screen.toJSON())).not.toMatch(/"type":"(Image|RCTImageView)"/);
      expect(screen.queryByTestId('avatar-photo')).toBeNull();
    },
  );

  it('el sticker para imprimir es blanco con QR negro', async () => {
    await render(<PrintableQr {...props} />);
    expect(screen.getByTestId('printable-sticker')).toHaveStyle({ backgroundColor: '#ffffff' });
    expect(screen.getByTestId('qr')).toHaveProp('accessibilityHint', 'black');
  });
});
