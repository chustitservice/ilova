import { useState } from 'react';
import { View } from 'react-native';

import { useSession } from '@/store/session';
import { colors, radius, space } from '@/theme/tokens';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { T } from './T';
import { Press } from './ui/Press';
import { Sheet } from './ui/Sheet';

/** Sarlavhadagi farzand tanlagich. Bitta farzand bo'lsa — faqat ko'rsatadi. */
export function ChildSwitcher({ onBoard = false }: { onBoard?: boolean }) {
  const { students, active, selectChild } = useSession();
  const [open, setOpen] = useState(false);
  if (!active) return null;
  const many = students.length > 1;
  const fg = onBoard ? colors.chalk : colors.ink;

  return (
    <>
      <Press
        disabled={!many}
        onPress={() => setOpen(true)}
        haptic="none"
        accessibilityRole="button"
        accessibilityLabel={`Farzand: ${active.firstName}${many ? '. Almashtirish' : ''}`}
        hitSlop={8}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: space.sm,
          paddingLeft: 4,
          paddingRight: many ? space.md : space.md,
          paddingVertical: 4,
          borderRadius: radius.chip,
          backgroundColor: onBoard ? colors.boardRaised : colors.sheet,
          borderWidth: onBoard ? 0 : 1,
          borderColor: colors.rule,
        }}>
        <Avatar name={`${active.firstName} ${active.lastName}`} uri={active.photoUrl} size={32} />
        <View>
          <T v="smallStrong" c={fg} numberOfLines={1}>{active.firstName}</T>
          <T v="micro" c={onBoard ? colors.chalkDim : colors.slate}>{active.className}</T>
        </View>
        {many ? <Icon name="chevron-down" size={16} color={onBoard ? colors.chalkDim : colors.slate} /> : null}
      </Press>

      <Sheet open={open} onClose={() => setOpen(false)}>
        <T v="title" style={{ marginBottom: space.lg }}>Kimni ko‘ramiz?</T>
        <View style={{ gap: space.sm }}>
          {students.map((s) => {
            const selected = s._id === active._id;
            return (
              <Press
                key={s._id}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                onPress={() => {
                  selectChild(s._id);
                  setOpen(false);
                }}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: space.md,
                  padding: space.md,
                  borderRadius: radius.block,
                  backgroundColor: selected ? colors.board : colors.sheet,
                }}>
                <Avatar name={`${s.firstName} ${s.lastName}`} uri={s.photoUrl} size={52} onBoard={selected} />
                <View style={{ flex: 1 }}>
                  <T v="subhead" c={selected ? colors.chalk : colors.ink}>{s.firstName} {s.lastName}</T>
                  <T v="small" c={selected ? colors.chalkDim : colors.slate}>
                    {s.className} sinf{s.classTeacher.name ? `, sinf rahbari ${s.classTeacher.name}` : ''}
                  </T>
                </View>
                {selected ? (
                  <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.sun, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="check" size={15} color={colors.board} />
                  </View>
                ) : null}
              </Press>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}
