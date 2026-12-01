// Matchers de React Native Testing Library (toBeVisible, toHaveTextContent, etc.).
import '@testing-library/react-native/matchers';

// i18n inicializado en español para todos los tests.
import '@/i18n';

// Área segura simulada (en la app la provee Expo Router).
jest.mock(
  'react-native-safe-area-context',
  () =>
    jest.requireActual<{ default: unknown }>('react-native-safe-area-context/jest/mock').default,
);
