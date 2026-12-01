import { Redirect, router } from 'expo-router';

import { pickPhoto } from '@/features/photo/photo';
import { ProfilePhotoPicker } from '@/features/photo/ProfilePhotoPicker';
import { ProfileForm } from '@/features/profile/ProfileForm';
import { useAppState } from '@/state/app-state';

export default function ProfileRoute() {
  const { consent, profile, saveProfile, photo, savePhoto, removePhoto } = useAppState();
  if (consent === null) return <Redirect href="/consent" />;

  return (
    <ProfileForm
      initialProfile={profile}
      header={
        <ProfilePhotoPicker
          photo={photo}
          pick={pickPhoto}
          onSave={savePhoto}
          onRemove={removePhoto}
        />
      }
      onSubmit={async (value) => {
        await saveProfile(value);
        router.back();
      }}
    />
  );
}
