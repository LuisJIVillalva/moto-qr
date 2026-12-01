import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ui } from './theme';

/**
 * Pantalla con scroll que respeta el área segura: en Android la app se dibuja de borde
 * a borde y, sin esto, la barra de navegación tapa los últimos botones.
 */
export function Screen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={ui.screen}
      contentContainerStyle={[ui.content, { paddingBottom: insets.bottom + 32 }]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}
