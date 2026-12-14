/**
 * Procesador de foto del perfil en el navegador:
 * - Recorte cuadrado centrado.
 * - Redimensionado a máximo 512×512 px.
 * - Compresión JPEG <= 300 KB.
 * - Al redibujar en `<canvas>`, se eliminan todos los metadatos EXIF (incluido GPS).
 */

export const MAX_PHOTO_SIDE = 512;
export const MAX_PHOTO_BYTES = 307_200; // 300 KB (límite del bucket `card-photos`).

export interface SquareCrop {
  sx: number;
  sy: number;
  size: number;
  targetSize: number;
}

/** Calcula el recorte cuadrado centrado y el lado final respetando `maxSide`. */
export const computeSquareCrop = (
  width: number,
  height: number,
  maxSide: number = MAX_PHOTO_SIDE,
): SquareCrop => {
  if (width <= 0 || height <= 0) {
    throw new Error('Dimensiones de imagen inválidas');
  }
  const size = Math.min(width, height);
  const sx = Math.floor((width - size) / 2);
  const sy = Math.floor((height - size) / 2);
  const targetSize = Math.min(size, maxSide);
  return { sx, sy, size, targetSize };
};

/**
 * Inspecciona segmentos de un JPEG y devuelve `true` si contiene un marcador APP1 (0xFFE1)
 * con cabecera `Exif\0\0`. Útil para verificar que las fotos subidas no arrastran GPS ni EXIF.
 */
export const hasExifMarker = (bytes: Uint8Array): boolean => {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return false;
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    const marker = bytes[offset + 1];
    // Start of Scan (0xDA) o End of Image (0xD9): terminan los metadatos.
    if (marker === 0xda || marker === 0xd9) break;
    const length = ((bytes[offset + 2] ?? 0) << 8) | (bytes[offset + 3] ?? 0);
    if (length < 2) break;
    if (marker === 0xe1 && offset + 10 <= bytes.length) {
      const signature = String.fromCharCode(
        bytes[offset + 4] ?? 0,
        bytes[offset + 5] ?? 0,
        bytes[offset + 6] ?? 0,
        bytes[offset + 7] ?? 0,
      );
      if (signature === 'Exif') return true;
    }
    offset += 2 + length;
  }
  return false;
};

const loadImage = (file: Blob): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada'));
    };
    img.src = objectUrl;
  });

const canvasToJpegBlob = (canvas: HTMLCanvasElement, quality: number): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error('No se pudo codificar la foto como JPEG'));
        else resolve(blob);
      },
      'image/jpeg',
      quality,
    );
  });

/**
 * Recorta, reduce y limpia los metadatos EXIF de una imagen en el navegador.
 * Devuelve un Blob `image/jpeg` <= 300 KB.
 */
export const processProfilePhoto = async (file: Blob): Promise<Blob> => {
  const image = await loadImage(file);
  const crop = computeSquareCrop(image.naturalWidth, image.naturalHeight);
  const canvas = document.createElement('canvas');
  canvas.width = crop.targetSize;
  canvas.height = crop.targetSize;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('El navegador no soporta procesamiento de imágenes');
  ctx.drawImage(
    image,
    crop.sx,
    crop.sy,
    crop.size,
    crop.size,
    0,
    0,
    crop.targetSize,
    crop.targetSize,
  );

  for (const quality of [0.85, 0.72, 0.58, 0.44, 0.32]) {
    const blob = await canvasToJpegBlob(canvas, quality);
    if (blob.size <= MAX_PHOTO_BYTES) return blob;
  }
  throw new Error('La foto supera el tamaño máximo permitido (300 KB)');
};
