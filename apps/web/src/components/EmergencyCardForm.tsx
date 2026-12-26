'use client';

import {
  BLOOD_TYPES,
  CONSENT_VERSION,
  emergencyCardSchema,
  MAX_CONTACTS,
  ORGAN_DONOR_OPTIONS,
  ProfileErrors,
  type BloodType,
  type OrganDonor,
  type StoredCard,
} from '@moto-qr/shared';
import Link from 'next/link';
import { useState, type ChangeEvent } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';

import { bloodTypeLabel, organDonorLabel } from '@/lib/format';
import { parseListText } from '@/lib/list-text';
import { processProfilePhoto } from '@/lib/photo';
import { createBrowserSupabaseClient } from '@/lib/supabase/browser';

interface FormValues {
  displayName: string;
  bloodType: BloodType | '';
  birthDate: string;
  allergiesText: string;
  conditionsText: string;
  medicationsText: string;
  insuranceProvider: string;
  insuranceMemberNumber: string;
  organDonor: OrganDonor;
  notes: string;
  contacts: { name: string; relationship: string; phone: string }[];
  consentAccepted: boolean;
}

interface EmergencyCardFormProps {
  mode: 'claim' | 'edit';
  cardId: string;
  userId: string;
  initialCard?: StoredCard;
  onSaved?: () => void;
}

const ERROR_MESSAGES: Record<string, string> = {
  [ProfileErrors.displayNameRequired]: 'Ingresá tu nombre para mostrar.',
  [ProfileErrors.displayNameTooLong]: 'El nombre no puede superar los 60 caracteres.',
  [ProfileErrors.bloodTypeRequired]: 'Elegí tu grupo sanguíneo (o "No sé").',
  [ProfileErrors.insuranceProviderRequired]:
    'Ingresá la obra social o prepaga a la que corresponde el número de afiliado.',
  [ProfileErrors.birthDateInvalid]: 'Ingresá una fecha de nacimiento válida (AAAA-MM-DD).',
  [ProfileErrors.birthDateInFuture]: 'La fecha de nacimiento no puede ser futura.',
  [ProfileErrors.phoneInvalid]: 'Ingresá un teléfono con código de país (ej. +54 9 379 400-0000).',
  [ProfileErrors.contactNameRequired]: 'Ingresá el nombre del contacto.',
  [ProfileErrors.contactsTooMany]: `Podés cargar hasta ${String(MAX_CONTACTS)} contactos.`,
  [ProfileErrors.textTooLong]: 'El texto supera el largo máximo permitido.',
  [ProfileErrors.itemRequired]: 'No dejes ítems vacíos en las listas.',
};

const translateError = (code: string): string => ERROR_MESSAGES[code] ?? 'Revisá este campo.';

const toDefaultValues = (card?: StoredCard): FormValues => ({
  displayName: card?.displayName ?? '',
  bloodType: card?.bloodType ?? '',
  birthDate: card?.birthDate ?? '',
  allergiesText: card?.allergies?.join(', ') ?? '',
  conditionsText: card?.conditions?.join(', ') ?? '',
  medicationsText: card?.medications?.join(', ') ?? '',
  insuranceProvider: card?.insurance?.provider ?? '',
  insuranceMemberNumber: card?.insurance?.memberNumber ?? '',
  organDonor: card?.organDonor ?? 'unspecified',
  notes: card?.notes ?? '',
  contacts:
    card?.contacts.map((c) => ({
      name: c.name,
      relationship: c.relationship ?? '',
      phone: c.phone,
    })) ?? [],
  consentAccepted: false,
});

export function EmergencyCardForm({
  mode,
  cardId,
  userId,
  initialCard,
  onSaved,
}: EmergencyCardFormProps) {
  const {
    register,
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    defaultValues: toDefaultValues(initialCard),
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'contacts' });

  const [hasExistingPhoto, setHasExistingPhoto] = useState(Boolean(initialCard?.hasPhoto));
  const [pendingPhotoBlob, setPendingPhotoBlob] = useState<Blob | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string | null>(
    initialCard?.hasPhoto ? `/e/${cardId}/foto` : null,
  );
  const [removePhotoRequested, setRemovePhotoRequested] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [activatedWithoutPhoto, setActivatedWithoutPhoto] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string | null>(null);

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const cleanBlob = await processProfilePhoto(file);
      if (photoPreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(photoPreviewUrl);
      setPendingPhotoBlob(cleanBlob);
      setRemovePhotoRequested(false);
      setPhotoPreviewUrl(URL.createObjectURL(cleanBlob));
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
    }
  };

  const handleRemovePhoto = () => {
    if (photoPreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(photoPreviewUrl);
    setPendingPhotoBlob(null);
    setPhotoPreviewUrl(null);
    setHasExistingPhoto(false);
    setRemovePhotoRequested(true);
    setPhotoError(null);
  };

  const onSubmit = async (values: FormValues) => {
    setValidationErrors([]);
    setSubmitError(null);
    setSavedMessage(null);

    if (mode === 'claim' && !values.consentAccepted) {
      setValidationErrors([
        'Debés aceptar el aviso de privacidad y el descargo médico antes de guardar.',
      ]);
      return;
    }

    const willHavePhoto = pendingPhotoBlob !== null || (hasExistingPhoto && !removePhotoRequested);

    const parsed = emergencyCardSchema.safeParse({
      displayName: values.displayName,
      bloodType: values.bloodType,
      birthDate: values.birthDate,
      allergies: parseListText(values.allergiesText),
      conditions: parseListText(values.conditionsText),
      medications: parseListText(values.medicationsText),
      insurance: {
        provider: values.insuranceProvider,
        memberNumber: values.insuranceMemberNumber,
      },
      organDonor: values.organDonor,
      notes: values.notes,
      contacts: values.contacts,
      ...(willHavePhoto ? { hasPhoto: true as const } : {}),
    });

    if (!parsed.success) {
      const messages = Array.from(
        new Set(parsed.error.issues.map((issue) => translateError(issue.message))),
      );
      setValidationErrors(messages);
      return;
    }

    try {
      const supabase = createBrowserSupabaseClient();
      const photoPath = `${userId}/photo.jpg`;

      const uploadPhoto = async (photo: Blob): Promise<boolean> => {
        const { error } = await supabase.storage
          .from('card-photos')
          .upload(photoPath, photo, { contentType: 'image/jpeg', upsert: true });
        return error === null;
      };

      if (mode === 'claim') {
        // Primero se activa el QR sin foto: si la activación falla, no queda una foto suelta ni
        // se pisa la de otra ficha activa de la misma cuenta.
        const { hasPhoto: _hasPhoto, ...cardWithoutPhoto } = parsed.data;
        const { error } = await supabase.rpc('claim_card', {
          p_card_id: cardId,
          p_payload: cardWithoutPhoto,
          p_consent_version: CONSENT_VERSION,
        });
        if (error) {
          setSubmitError(
            'No se pudo activar este QR (puede haber sido activado recientemente o ya tenés otro sticker activo).',
          );
          return;
        }
        if (pendingPhotoBlob !== null) {
          // El QR ya está activo: cualquier falla desde acá afecta solo a la foto.
          const published = await uploadPhoto(pendingPhotoBlob)
            .then(async (uploaded) => {
              if (!uploaded) return false;
              const update = await supabase.rpc('update_my_card', { p_payload: parsed.data });
              return update.error === null;
            })
            .catch(() => false);
          if (!published) {
            setActivatedWithoutPhoto(true);
            return;
          }
        }
        window.location.href = `/e/${cardId}`;
        return;
      }

      // Al editar: subir la foto nueva ANTES de publicar `hasPhoto: true`.
      if (pendingPhotoBlob !== null && !(await uploadPhoto(pendingPhotoBlob))) {
        setSubmitError('No se pudo subir la foto. Intentá nuevamente.');
        return;
      }

      const { error } = await supabase.rpc('update_my_card', { p_payload: parsed.data });
      if (error) {
        setSubmitError('No pudimos guardar los cambios. Intentá nuevamente.');
        return;
      }

      // Al quitar la foto: primero actualizamos el payload sin `hasPhoto` y luego borramos del bucket.
      if (removePhotoRequested && pendingPhotoBlob === null) {
        const { error: removeError } = await supabase.storage
          .from('card-photos')
          .remove([photoPath]);
        if (removeError) {
          // `removePhotoRequested` sigue activo: guardar de nuevo reintenta el borrado.
          setSubmitError(
            'La ficha se guardó sin foto, pero no pudimos borrar el archivo del servidor. Guardá de nuevo para reintentar.',
          );
          return;
        }
        setRemovePhotoRequested(false);
      }
      if (pendingPhotoBlob !== null) {
        setHasExistingPhoto(true);
        setPendingPhotoBlob(null);
      }

      setSavedMessage('Ficha actualizada. Los cambios ya son visibles al escanear tu QR.');
      onSaved?.();
    } catch {
      setSubmitError(
        'Error de conexión al guardar la ficha. Verificá tu señal e intentá de nuevo.',
      );
    }
  };

  if (activatedWithoutPhoto) {
    return (
      <section className="card-panel" role="alert" data-testid="activated-without-photo">
        <h2>Tu MotoQR ya está activo</h2>
        <p>Guardamos tu ficha, pero no pudimos subir la foto. Podés agregarla desde Mi ficha.</p>
        <Link href="/mi-ficha" className="btn btn-primary">
          Ir a Mi ficha
        </Link>
      </section>
    );
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(onSubmit)(e)}
      className="form-stack"
      noValidate
      data-testid="emergency-card-form"
    >
      <p className="muted-copy">
        Todo lo que cargues acá será visible al escanear tu MotoQR. Solo el nombre y el grupo
        sanguíneo son obligatorios: dejá vacío cualquier dato que prefieras no mostrar.
      </p>

      <fieldset className="card-panel">
        <legend>Datos vitales</legend>

        <div className="field">
          <label htmlFor="displayName">Nombre para mostrar *</label>
          <input id="displayName" type="text" maxLength={60} {...register('displayName')} />
        </div>

        <div className="field">
          <label htmlFor="bloodType">Grupo sanguíneo *</label>
          <select id="bloodType" {...register('bloodType')}>
            <option value="">Elegí una opción</option>
            {BLOOD_TYPES.map((type) => (
              <option key={type} value={type}>
                {type === 'unknown' ? 'No sé' : bloodTypeLabel(type)}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="allergiesText">Alergias (separadas por coma)</label>
          <input
            id="allergiesText"
            type="text"
            placeholder="Ej. Penicilina, Ibuprofeno"
            {...register('allergiesText')}
          />
        </div>

        <div className="field">
          <label htmlFor="conditionsText">
            Condiciones críticas / patologías (separadas por coma)
          </label>
          <input
            id="conditionsText"
            type="text"
            placeholder="Ej. Diabetes tipo 1, Asma"
            {...register('conditionsText')}
          />
        </div>
      </fieldset>

      <fieldset className="card-panel">
        <legend>Contactos de emergencia (hasta {MAX_CONTACTS})</legend>
        {fields.map((field, index) => (
          <div key={field.id} className="contact-row">
            <div className="field">
              <label htmlFor={`contact-name-${index}`}>Nombre *</label>
              <input
                id={`contact-name-${index}`}
                type="text"
                maxLength={60}
                {...register(`contacts.${index}.name`)}
              />
            </div>
            <div className="field">
              <label htmlFor={`contact-rel-${index}`}>Relación (opcional)</label>
              <input
                id={`contact-rel-${index}`}
                type="text"
                maxLength={40}
                placeholder="Ej. Pareja, Madre, Hermano"
                {...register(`contacts.${index}.relationship`)}
              />
            </div>
            <div className="field">
              <label htmlFor={`contact-phone-${index}`}>Teléfono con código de país *</label>
              <input
                id={`contact-phone-${index}`}
                type="tel"
                placeholder="+54 9 379 400-0000"
                {...register(`contacts.${index}.phone`)}
              />
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                remove(index);
              }}
            >
              Quitar contacto
            </button>
          </div>
        ))}
        {fields.length < MAX_CONTACTS && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              append({ name: '', relationship: '', phone: '' });
            }}
          >
            + Agregar contacto
          </button>
        )}
      </fieldset>

      <fieldset className="card-panel">
        <legend>Otros datos (opcionales)</legend>

        <div className="field">
          <label htmlFor="birthDate">Fecha de nacimiento</label>
          <input id="birthDate" type="date" {...register('birthDate')} />
        </div>

        <div className="field">
          <label htmlFor="medicationsText">Medicación habitual (separada por coma)</label>
          <input
            id="medicationsText"
            type="text"
            placeholder="Ej. Insulina, Enalapril"
            {...register('medicationsText')}
          />
        </div>

        <div className="field">
          <label htmlFor="insuranceProvider">Obra social / prepaga</label>
          <input
            id="insuranceProvider"
            type="text"
            maxLength={80}
            placeholder="Ej. OSDE, IOSCOR"
            {...register('insuranceProvider')}
          />
        </div>

        <div className="field">
          <label htmlFor="insuranceMemberNumber">Número de afiliado</label>
          <input
            id="insuranceMemberNumber"
            type="text"
            maxLength={40}
            {...register('insuranceMemberNumber')}
          />
        </div>

        <div className="field">
          <label htmlFor="organDonor">Donante de órganos</label>
          <select id="organDonor" {...register('organDonor')}>
            {ORGAN_DONOR_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {organDonorLabel(option)}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="notes">Observaciones</label>
          <textarea
            id="notes"
            rows={3}
            maxLength={500}
            placeholder="Ej. Usa lentes de contacto"
            {...register('notes')}
          />
        </div>
      </fieldset>

      <fieldset className="card-panel">
        <legend>Foto del titular (opcional)</legend>
        <p className="muted-copy">
          Se recorta cuadrada y se eliminan automáticamente los metadatos EXIF/GPS antes de subirla.
        </p>
        {photoPreviewUrl && (
          <div className="photo-preview-row">
            <img
              src={photoPreviewUrl}
              alt="Vista previa de tu foto"
              className="photo"
              width={88}
              height={88}
            />
            <button type="button" className="btn btn-secondary" onClick={handleRemovePhoto}>
              Quitar foto
            </button>
          </div>
        )}
        <div className="field">
          <label htmlFor="profilePhoto">Elegir o sacar foto</label>
          <input
            id="profilePhoto"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handlePhotoChange(e)}
          />
        </div>
        {photoError && (
          <p className="field-error" role="alert">
            {photoError}
          </p>
        )}
      </fieldset>

      {mode === 'claim' && (
        <section className="draft-banner" aria-label="Consentimiento informado">
          <label className="consent-label">
            <input
              type="checkbox"
              {...register('consentAccepted')}
              data-testid="consent-checkbox"
            />
            <span>
              Acepto que los datos médicos y la foto que cargo sean visibles al escanear mi MotoQR,
              que mi correo de Google se utilice únicamente para administrar mi ficha, que MotoQR no
              reemplaza la atención médica profesional, y leí la{' '}
              <Link href="/privacidad" target="_blank" rel="noopener noreferrer">
                Política de privacidad
              </Link>
              .
            </span>
          </label>
        </section>
      )}

      {validationErrors.length > 0 && (
        <div className="error-box" role="alert" data-testid="validation-errors">
          <ul>
            {validationErrors.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        </div>
      )}

      {submitError && (
        <p className="field-error" role="alert">
          {submitError}
        </p>
      )}

      {savedMessage && (
        <p className="status-banner" role="status">
          {savedMessage}
        </p>
      )}

      <button type="submit" className="btn btn-primary" disabled={isSubmitting}>
        {isSubmitting
          ? 'Guardando…'
          : mode === 'claim'
            ? 'Activar mi MotoQR y guardar ficha'
            : 'Guardar cambios'}
      </button>
    </form>
  );
}
