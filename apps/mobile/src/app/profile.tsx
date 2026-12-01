import { Redirect, router } from 'expo-router';

import { ProfileForm } from '@/features/profile/ProfileForm';
import { useAppState } from '@/state/app-state';

export default function ProfileRoute() {
  const { consent, profile, saveProfile } = useAppState();
  if (consent === null) return <Redirect href="/consent" />;

  return (
    <ProfileForm
      initialProfile={profile}
      onSubmit={async (value) => {
        await saveProfile(value);
        router.back();
      }}
    />
  );
}
