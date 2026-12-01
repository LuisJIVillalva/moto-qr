import { DEFAULT_VISIBILITY } from '@moto-qr/shared';
import { Redirect } from 'expo-router';

import { VisibilityScreen } from '@/features/profile/VisibilityScreen';
import { useAppState } from '@/state/app-state';

export default function VisibilityRoute() {
  const { consent, visibility, saveVisibility } = useAppState();
  if (consent === null) return <Redirect href="/consent" />;

  return (
    <VisibilityScreen visibility={visibility ?? DEFAULT_VISIBILITY} onChange={saveVisibility} />
  );
}
