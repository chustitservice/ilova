import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import type { LocalFile } from '@/api/types';

/** Cloudinary bepul tarifidagi chegara. */
const MAX_MB = 10;

export type AttachSource = 'camera' | 'gallery' | 'pdf';

function checked(f: LocalFile): LocalFile {
  if (f.size && f.size > MAX_MB * 1024 * 1024) throw new Error(`Fayl juda katta: ${Math.ceil(f.size / 1024 / 1024)} MB. Eng ko‘pi ${MAX_MB} MB.`);
  return f;
}

/** Rasm yoki PDF tanlash. Bekor qilinsa — null. Ruxsat berilmasa yoki fayl katta bo'lsa — xato matni bilan throw. */
export async function pickFile(source: AttachSource): Promise<LocalFile | null> {
  if (source === 'pdf') {
    const r = await DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true });
    if (r.canceled) return null;
    const a = r.assets[0];
    return checked({ uri: a.uri, name: a.name, type: 'pdf', mime: 'application/pdf', size: a.size, web: a.file as Blob | undefined });
  }
  if (source === 'camera' && Platform.OS !== 'web') {
    const p = await ImagePicker.requestCameraPermissionsAsync();
    if (!p.granted) throw new Error('Kameraga ruxsat berilmagan. Telefon sozlamalaridan yoqing yoki galereyadan tanlang.');
  }
  // 0.6 — daftar va kitob sahifasi aniq o'qiladi, mobil internetda ham tez yuklanadi
  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6 };
  const r = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
  if (r.canceled) return null;
  const a = r.assets[0];
  return checked({ uri: a.uri, name: a.fileName ?? 'rasm.jpg', type: 'image', mime: a.mimeType ?? 'image/jpeg', size: a.fileSize, web: a.file as Blob | undefined });
}
