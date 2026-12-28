import { Alert, Linking, Platform, ScrollView, View } from 'react-native';

import { isDemo } from '@/api/client';
import type { PickupPerson } from '@/api/types';
import { Avatar } from '@/components/Avatar';
import { Photo } from '@/components/Photo';
import { Icon, type IconName } from '@/components/Icon';
import { SectionTitle } from '@/components/Screen';
import { StackHeader } from '@/components/StackHeader';
import { T } from '@/components/T';
import { Press } from '@/components/ui/Press';
import { usePush, type PushStatus } from '@/lib/push';
import { useActiveChild, useSession } from '@/store/session';
import { colors, radius, space } from '@/theme/tokens';

const tel = (p: string) => Linking.openURL(`tel:${p.replace(/\s/g, '')}`);

const PUSH_TEXT: Record<PushStatus, { title: string; sub: string; fix?: 'settings' | 'retry' }> = {
  idle: { title: 'Bildirishnomalar tekshirilmoqda', sub: 'Bir oz kuting' },
  enabled: { title: 'Bildirishnomalar yoqilgan', sub: 'Kelish, ketish va yangi baho haqida darhol xabar beramiz' },
  denied: { title: 'Bildirishnomalar o‘chirilgan', sub: 'Telefon sozlamalarida ilovaga ruxsat bering', fix: 'settings' },
  unsupported: { title: 'Bu qurilmada push xabar yo‘q', sub: 'Push xabarlar faqat telefonda ishlaydi. Xabarlar ro‘yxati ilovada ko‘rinib turadi.' },
  'no-project': { title: 'Push xabarlar sozlanmagan', sub: 'Ilova hali EAS loyihasiga ulanmagan' },
  error: { title: 'Bildirishnomalar ulanmadi', sub: 'Qayta urinish uchun bosing', fix: 'retry' },
};

export default function ProfileScreen() {
  const child = useActiveChild();
  const { parent, signOut } = useSession();
  const push = usePush();
  const pushText = PUSH_TEXT[push.status];
  const leave = async () => {
    await push.unregister();
    await signOut();
  };

  const confirmSignOut = () => {
    if (Platform.OS === 'web') {
      if (window.confirm('Hisobdan chiqasizmi?')) leave();
      return;
    }
    Alert.alert('Hisobdan chiqish', 'Qayta kirish uchun SMS kod kerak bo‘ladi.', [
      { text: 'Bekor qilish', style: 'cancel' },
      { text: 'Chiqish', style: 'destructive', onPress: leave },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <StackHeader title="Profil" close />
      <ScrollView contentContainerStyle={{ paddingHorizontal: space.xl, paddingBottom: space.xxxl * 2, width: '100%', maxWidth: 560, alignSelf: 'center' }}>
        <View style={{ backgroundColor: colors.board, borderRadius: radius.panel, padding: space.xl, marginTop: space.sm, alignItems: 'center' }}>
          <Avatar name={`${child.firstName} ${child.lastName}`} uri={child.photoUrl} size={88} onBoard ring />
          <T v="title" c={colors.chalk} style={{ marginTop: space.md, textAlign: 'center' }}>{child.firstName} {child.lastName}</T>
          <View style={{ marginTop: space.sm, backgroundColor: colors.boardRaised, borderRadius: radius.chip, paddingHorizontal: space.md, paddingVertical: 4 }}>
            <T v="smallStrong" c={colors.chalkDim}>{child.className} sinf</T>
          </View>
        </View>

        {child.classTeacher.name ? (
          <>
            <SectionTitle>Sinf rahbari</SectionTitle>
            <Group>
              <Item icon="user" title={child.classTeacher.name} sub={child.classTeacher.phone} action="phone" onPress={() => tel(child.classTeacher.phone)} />
            </Group>
          </>
        ) : null}

        <SectionTitle>Olib ketishga ruxsat berilganlar</SectionTitle>
        <T v="small" c={colors.slate} style={{ marginTop: -space.sm, marginBottom: space.md }}>
          Qo‘riqchi bolani faqat shu ro‘yxatdagi odamlarga topshiradi. O‘zgartirish uchun maktab ma’muriyatiga murojaat qiling.
        </T>
        <Group>
          {child.pickupPersons.length ? child.pickupPersons.map((p) => (
            <PickupRow key={p.name + p.phone} person={p} />
          )) : <Item icon="shield" title="Ro‘yxat hali to‘ldirilmagan" sub="Ma’muriyatga olib ketuvchilar ismi va raqamini bering" />}
        </Group>

        <SectionTitle>Sog‘liq</SectionTitle>
        <Group>
          <Item
            icon="alert-circle"
            title={child.allergies.length ? `Allergiya: ${child.allergies.join(', ')}` : 'Allergiya qayd etilmagan'}
            sub="Oshxona menyuni shu ma’lumotga qarab moslaydi"
            tone={child.allergies.length ? 'alert' : undefined}
          />
        </Group>

        <SectionTitle>Bildirishnomalar</SectionTitle>
        <Group>
          <Item
            icon={push.status === 'enabled' ? 'bell' : 'bell-off'}
            title={pushText.title}
            sub={pushText.sub}
            tone={push.status === 'denied' || push.status === 'error' ? 'alert' : undefined}
            onPress={pushText.fix === 'settings' ? () => Linking.openSettings() : pushText.fix === 'retry' ? push.enable : undefined}
          />
        </Group>

        <SectionTitle>Hisob</SectionTitle>
        <Group>
          <Item icon="smartphone" title={parent?.fullName ?? ''} sub={parent?.phone} />
          <Item icon="log-out" title="Hisobdan chiqish" onPress={confirmSignOut} tone="alert" />
        </Group>

        {isDemo ? (
          <T v="small" c={colors.mist} style={{ marginTop: space.xl, textAlign: 'center' }}>
            Namunaviy ma’lumotlar ko‘rsatilmoqda.
          </T>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Group({ children }: { children: React.ReactNode }) {
  return <View style={{ backgroundColor: colors.sheet, borderRadius: radius.block, overflow: 'hidden' }}>{children}</View>;
}

function IconTile({ name, tone }: { name: IconName; tone?: 'alert' }) {
  return (
    <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: tone === 'alert' ? colors.alertSoft : colors.paper, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={name} size={17} color={tone === 'alert' ? colors.alert : colors.board} />
    </View>
  );
}

function Item({ icon, title, sub, onPress, action, tone }: { icon: IconName; title: string; sub?: string; onPress?: () => void; action?: IconName; tone?: 'alert' }) {
  const fg = tone === 'alert' ? colors.alert : colors.ink;
  return (
    <Press
      onPress={onPress}
      disabled={!onPress}
      scale={0.985}
      accessibilityRole={onPress ? 'button' : undefined}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderBottomWidth: 1, borderBottomColor: colors.rule, marginBottom: -1 }}>
      <IconTile name={icon} tone={tone} />
      <View style={{ flex: 1 }}>
        <T v="bodyStrong" c={fg}>{title}</T>
        {sub ? <T v="small" c={colors.slate}>{sub}</T> : null}
      </View>
      {action ? (
        <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.board, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={action} size={16} color={colors.chalk} />
        </View>
      ) : onPress ? (
        <Icon name="chevron-right" size={18} color={colors.mist} />
      ) : null}
    </Press>
  );
}

/** Olib ketuvchi: surati bo'lsa — katta surat (qo'riqchi shu bo'yicha taniydi), bo'lmasa bosh harflar. */
function PickupRow({ person }: { person: PickupPerson }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderBottomWidth: 1, borderBottomColor: colors.rule, marginBottom: -1 }}>
      {person.photoUrl ? (
        <Photo uri={person.photoUrl} size={56} radius={28} fallback="user" label={`${person.name} surati`} />
      ) : (
        <Avatar name={person.name} size={56} />
      )}
      <View style={{ flex: 1 }}>
        <T v="bodyStrong">{person.name}</T>
        <T v="small" c={colors.slate}>{[person.relation, person.phone].filter(Boolean).join(', ')}</T>
        {!person.photoUrl ? <T v="micro" c={colors.mist} style={{ marginTop: 2 }}>Surati hali yuklanmagan</T> : null}
      </View>
      {person.phone ? (
        <Press
          onPress={() => tel(person.phone)}
          haptic="tap"
          accessibilityRole="button"
          accessibilityLabel={`${person.name}ga qo‘ng‘iroq qilish`}
          hitSlop={6}
          style={{ width: 38, height: 38, borderRadius: 19, backgroundColor: colors.board, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="phone" size={16} color={colors.chalk} />
        </Press>
      ) : null}
    </View>
  );
}
