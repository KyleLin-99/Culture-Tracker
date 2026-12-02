// Taking, shrinking and keeping plate photos on a phone.
//
// A photo is resized to at most 1600 px on its longest side and saved as a JPEG
// (about 200-400 KB), then copied into the app's own folder so it survives until
// it has been uploaded, even after days without signal. The web build has no
// offline copy: see photos.web.ts.

import { Directory, File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { shrinkTo } from '@/domain/photos';

export type PhotoSource = 'camera' | 'library';

/** Opens the camera or photo library; returns the saved file's address, or null when cancelled. */
export async function pickPhoto(source: PhotoSource): Promise<string | null> {
  if (source === 'camera') {
    const ok = await ImagePicker.requestCameraPermissionsAsync();
    if (!ok.granted) throw new Error('Allow camera access in your phone settings to take photos');
  }
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
  const result =
    source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];

  let image = ImageManipulator.manipulate(asset.uri);
  const size = shrinkTo(asset.width, asset.height);
  if (size) image = image.resize(size);
  const rendered = await image.renderAsync();
  const saved = await rendered.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

  // Keep it where the system won't clear it.
  const dir = new Directory(Paths.document, 'photos');
  dir.create({ intermediates: true, idempotent: true });
  const kept = new File(dir, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`);
  new File(saved.uri).copy(kept);
  return kept.uri;
}

/** The file's bytes, for uploading. */
export async function readPhoto(uri: string): Promise<ArrayBuffer> {
  return new File(uri).arrayBuffer();
}

/** Deletes a kept file once it is safely uploaded or no longer wanted. */
export async function deletePhotoFile(uri: string): Promise<void> {
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {
    // Already gone: nothing to clean up.
  }
}
