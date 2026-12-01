import { router } from 'expo-router';

import { ConsentScreen } from '@/features/consent/ConsentScreen';
import { useAppState } from '@/state/app-state';

export default function ConsentRoute() {
  const { acceptConsent } = useAppState();
  return (
    <ConsentScreen
      onAccept={async () => {
        await acceptConsent();
        router.replace('/');
      }}
    />
  );
}
