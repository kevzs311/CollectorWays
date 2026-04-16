import type { ReferencePhoto } from '../types';
import { makeId } from './helpers';

export const MAX_REFERENCE_PHOTOS = 3;
const MAX_IMAGE_DIMENSION = 960;
const JPEG_QUALITY = 0.62;

export function appendReferencePhotos(
  existingPhotos: ReferencePhoto[],
  incomingPhotos: ReferencePhoto[],
): ReferencePhoto[] {
  return [...existingPhotos, ...incomingPhotos].slice(0, MAX_REFERENCE_PHOTOS);
}

export async function prepareReferencePhotos(
  files: FileList | File[],
  uploadedByUserId: string,
): Promise<ReferencePhoto[]> {
  const imageFiles = Array.from(files)
    .filter((file) => file.type.startsWith('image/'))
    .slice(0, MAX_REFERENCE_PHOTOS);

  return Promise.all(
    imageFiles.map(async (file, index) => {
      const sourceDataUrl = await fileToDataUrl(file);
      const optimizedDataUrl = await optimizeImageDataUrl(sourceDataUrl, file.type || 'image/jpeg');

      return {
        id: makeId('photo'),
        name: normalizeFileName(file.name, index),
        dataUrl: optimizedDataUrl,
        mimeType: inferMimeType(optimizedDataUrl, file.type || 'image/jpeg'),
        createdAt: new Date().toISOString(),
        uploadedByUserId,
      } satisfies ReferencePhoto;
    }),
  );
}

function normalizeFileName(fileName: string, index: number): string {
  const trimmedName = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  return trimmedName || `Reference ${index + 1}`;
}

function inferMimeType(dataUrl: string, fallback: string): string {
  const match = dataUrl.match(/^data:(.*?);base64,/);
  return match?.[1] ?? fallback;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
        return;
      }

      reject(new Error('The selected file could not be read.'));
    };
    reader.onerror = () => reject(new Error('The selected file could not be read.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The selected image could not be processed.'));
    image.src = dataUrl;
  });
}

async function optimizeImageDataUrl(dataUrl: string, mimeType: string): Promise<string> {
  const image = await loadImage(dataUrl);
  const scale = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  if (!context) {
    return dataUrl;
  }

  canvas.width = width;
  canvas.height = height;
  context.drawImage(image, 0, 0, width, height);

  if (mimeType === 'image/svg+xml') {
    return dataUrl;
  }

  return canvas.toDataURL('image/jpeg', JPEG_QUALITY);
}
