import { openBrowserAsync } from 'expo-web-browser';
import { Linking } from 'react-native';

import type { HomeworkFile } from '@/api/types';
import { colors, radius, space } from '@/theme/tokens';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { T } from './T';
import { Press } from './ui/Press';

/** Kartadagi kichik nusxa: to'liq rasm o'rniga yengilini yuklaymiz (mobil internet tejaladi). */
const thumb = (url: string) => url.replace('/image/upload/', '/image/upload/c_fill,g_north,w_900,h_420,q_auto,f_auto/');

const open = (url: string) => openBrowserAsync(url).catch(() => Linking.openURL(url)).catch(() => {});

/** Vazifaga biriktirilgan rasm yoki PDF. Bosilsa to'liq ochiladi: kattalashtirish va saqlash mumkin. */
export function Attachment({ file, onBoard = false }: { file: HomeworkFile; onBoard?: boolean }) {
  if (file.type === 'image') {
    return (
      <Press onPress={() => open(file.url)} scale={0.985} accessibilityRole="imagebutton" accessibilityLabel="Biriktirilgan rasmni ochish" style={{ marginTop: space.md }}>
        <Photo uri={thumb(file.url)} width="100%" height={150} radius={radius.small} style={{ borderWidth: 1, borderColor: onBoard ? 'transparent' : colors.rule }} />
      </Press>
    );
  }
  return (
    <Press
      onPress={() => open(file.url)}
      scale={0.985}
      accessibilityRole="button"
      accessibilityLabel="Biriktirilgan PDF faylni ochish"
      style={{ marginTop: space.md, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.small, backgroundColor: onBoard ? colors.boardDeep : colors.paper }}>
      <Icon name="file-text" size={18} color={onBoard ? colors.chalk : colors.board} />
      <T v="bodyStrong" c={onBoard ? colors.chalk : colors.ink} style={{ flex: 1 }}>PDF faylni ochish</T>
      <Icon name="external-link" size={16} color={onBoard ? colors.chalkDim : colors.mist} />
    </Press>
  );
}
