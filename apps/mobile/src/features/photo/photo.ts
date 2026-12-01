import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { z } from 'zod';

/** Tamaño final de la foto (cuadrada). */
export const PHOTO_SIZE = 512;
export const PHOTO_JPEG_QUALITY = 0.75;

/** Foto guardada en la base cifrada: JPEG en base64 y su hash (para saber si cambió). */
export const storedPhotoSchema = z.object({ base64: z.string().min(1), hash: z.string().min(1) });
export type StoredPhoto = z.infer<typeof storedPhotoSchema>;

export type PhotoSource = 'library' | 'camera';

export type PickPhotoResult =
  { status: 'ok'; photo: StoredPhoto } | { status: 'cancelled' } | { status: 'denied' };

export interface PhotoDeps {
  requestPermission: (source: PhotoSource) => Promise<boolean>;
  /** Abre la galería o la cámara con recorte 1:1; devuelve la URI elegida o null. */
  launch: (source: PhotoSource) => Promise<string | null>;
  /** Reduce a PHOTO_SIZE y recodifica a JPEG (descarta los metadatos EXIF). */
  process: (uri: string) => Promise<string>;
  sha256: (value: string) => Promise<string>;
  /** Borra un archivo temporal (no falla si ya no existe). */
  discard: (uri: string) => void;
}

/**
 * Carpetas temporales donde el selector y el procesador de imágenes dejan copias.
 * Las originales pueden tener metadatos (cámara, fecha, ubicación): la app solo conserva
 * la versión procesada dentro de la base cifrada.
 */
const TEMPORARY_PHOTO_DIRS = ['ImagePicker', 'ImageManipulator'] as const;

const discardFile = (uri: string): void => {
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
  } catch {
    // Un temporal que no se pudo borrar no debe romper la carga de la foto.
  }
};

/** Vacía las carpetas temporales de imágenes (al quitar la foto o borrar todos los datos). */
export const purgeTemporaryPhotoFiles = (): void => {
  for (const name of TEMPORARY_PHOTO_DIRS) {
    try {
      const dir = new Directory(Paths.cache, name);
      if (dir.exists) dir.delete();
    } catch {
      // Sin la carpeta no hay nada que borrar.
    }
  }
};

const nativeDeps: PhotoDeps = {
  requestPermission: async (source) => {
    const result =
      source === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    return result.granted;
  },
  launch: async (source) => {
    const options: ImagePicker.ImagePickerOptions = {
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
      // No pedimos metadatos al selector; igual se descartan al recodificar.
      exif: false,
    };
    const result =
      source === 'camera'
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
    return result.canceled ? null : (result.assets[0]?.uri ?? null);
  },
  process: async (uri) => {
    const rendered = await ImageManipulator.manipulate(uri)
      .resize({ width: PHOTO_SIZE, height: PHOTO_SIZE })
      .renderAsync();
    const saved = await rendered.saveAsync({
      format: SaveFormat.JPEG,
      compress: PHOTO_JPEG_QUALITY,
      base64: true,
    });
    // El archivo procesado ya no hace falta: la foto se guarda en base64 en la base cifrada.
    discardFile(saved.uri);
    if (!saved.base64) throw new Error('No se pudo procesar la foto');
    return saved.base64;
  },
  sha256: (value) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value),
  discard: discardFile,
};

/**
 * Elige una foto de la galería o la cámara y la deja lista para guardar: cuadrada,
 * de 512 px, en JPEG y sin metadatos (spec emergency-profile).
 */
export const pickPhoto = async (
  source: PhotoSource,
  deps: PhotoDeps = nativeDeps,
): Promise<PickPhotoResult> => {
  if (!(await deps.requestPermission(source))) return { status: 'denied' };
  const uri = await deps.launch(source);
  if (uri === null) return { status: 'cancelled' };
  try {
    const base64 = await deps.process(uri);
    return { status: 'ok', photo: { base64, hash: await deps.sha256(base64) } };
  } finally {
    // La copia original del selector puede tener metadatos: no se deja en el celular.
    deps.discard(uri);
  }
};

/** Decodifica base64 a bytes (para subir la foto). */
export const base64ToBytes = (base64: string): Uint8Array<ArrayBuffer> => {
  const binary = globalThis.atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
};

/** Marcador JPEG "APP1" con "Exif": si aparece, la imagen trae metadatos EXIF. */
export const hasExifSegment = (bytes: Uint8Array): boolean => {
  for (let i = 0; i + 9 < bytes.length; i++) {
    if (
      bytes[i] === 0xff &&
      bytes[i + 1] === 0xe1 &&
      bytes[i + 4] === 0x45 && // E
      bytes[i + 5] === 0x78 && // x
      bytes[i + 6] === 0x69 && // i
      bytes[i + 7] === 0x66 // f
    ) {
      return true;
    }
  }
  return false;
};
