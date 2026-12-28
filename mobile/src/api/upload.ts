import { Platform } from 'react-native';

import type { LocalFile, UploadedFile } from './types';

export interface UploadTicket {
  url: string;
  fields: Record<string, string | number>;
}

/** Faylni server bergan ruxsat bilan to'g'ridan-to'g'ri Cloudinary'ga yuklaydi. onProgress: 0..1 */
export function uploadToCloudinary(ticket: UploadTicket, file: LocalFile, onProgress?: (p: number) => void): Promise<UploadedFile> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(ticket.fields)) form.append(k, String(v));
    if (Platform.OS === 'web' && file.web) form.append('file', file.web, file.name);
    // React Native fayl qismini { uri, name, type } ko'rinishida oladi
    else form.append('file', { uri: file.uri, name: file.name, type: file.mime } as unknown as Blob);

    // fetch emas: yuklash foizini faqat XHR beradi
    const xhr = new XMLHttpRequest();
    const fail = () => reject(new Error('Fayl yuklanmadi. Internetni tekshirib, qayta urinib ko‘ring.'));
    xhr.open('POST', ticket.url);
    xhr.timeout = 120_000;
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total) onProgress?.(e.loaded / e.total);
    };
    xhr.onerror = fail;
    xhr.ontimeout = fail;
    xhr.onload = () => {
      try {
        const r = JSON.parse(xhr.responseText);
        if (xhr.status !== 200 || !r.public_id) throw new Error(r.error?.message);
        resolve({ type: file.type, publicId: r.public_id, version: r.version, signature: r.signature });
      } catch (e) {
        console.warn('Cloudinary', xhr.status, e);
        fail();
      }
    };
    xhr.send(form);
  });
}
