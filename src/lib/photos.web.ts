// Web version: the browser's file picker, shrunk in a canvas. Nothing is kept
// offline on the web, so photos upload straight away.

import { scaledSize } from '@/domain/photos';

export type PhotoSource = 'camera' | 'library';

export async function pickPhoto(source: PhotoSource): Promise<string | null> {
  const file = await new Promise<File | null>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (source === 'camera') input.setAttribute('capture', 'environment');
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
  if (!file) return null;
  const bitmap = await createImageBitmap(file);
  const { width: w, height: h } = scaledSize(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.8));
  if (!blob) throw new Error("That photo couldn't be read");
  return URL.createObjectURL(blob);
}

export async function readPhoto(uri: string): Promise<ArrayBuffer> {
  return (await fetch(uri)).arrayBuffer();
}

export async function deletePhotoFile(uri: string): Promise<void> {
  if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
}
