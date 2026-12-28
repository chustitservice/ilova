import { View } from 'react-native';

import type { Homework } from '@/api/types';
import { addDays, parseYmd, shortDate, WEEKDAYS, ymd } from '@/lib/time';
import { colors, radius, space } from '@/theme/tokens';
import { Attachment } from './Attachment';
import { Icon } from './Icon';
import { T } from './T';
import { Press } from './ui/Press';

/** "Bugun", "Ertaga", "21-dekabr, dushanba" */
export function dueLabel(date: string, now = new Date()) {
  if (date === ymd(now)) return 'Bugun';
  if (date === ymd(addDays(now, 1))) return 'Ertaga';
  if (date === ymd(addDays(now, -1))) return 'Kecha';
  const d = parseYmd(date);
  return `${shortDate(d)}, ${WEEKDAYS[d.getDay()].toLowerCase()}`;
}

/** Bitta uy vazifasi kartasi. done/onToggle — ota-ona belgilashi; onDelete — o'qituvchi uchun. */
export function HomeworkCard({
  hw,
  done,
  onToggle,
  onDelete,
  showClass = false,
  onBoard = false,
}: {
  /** Doska (v3) ekranlarida — to'q panel, och matn. */
  onBoard?: boolean;
  hw: Homework;
  done?: boolean;
  onToggle?: () => void;
  onDelete?: () => void;
  showClass?: boolean;
}) {
  const overdue = !done && onToggle && hw.dueDate < ymd(new Date());
  const c = onBoard
    ? { bg: colors.boardRaised, edge: colors.boardLine, title: colors.chalk, sub: colors.chalkDim, faint: colors.chalkDim, subject: colors.leafBright, ok: colors.leafBright, bad: colors.alertBright, box: colors.chalkDim }
    : { bg: colors.sheet, edge: colors.board, title: colors.ink, sub: colors.slate, faint: colors.mist, subject: colors.leaf, ok: colors.leaf, bad: colors.alert, box: colors.ruleStrong };
  return (
    <View
      style={{
        backgroundColor: c.bg,
        borderRadius: radius.block,
        borderLeftWidth: 3,
        borderLeftColor: overdue ? c.bad : done ? c.ok : c.edge,
        padding: space.lg,
        marginBottom: space.sm,
        flexDirection: 'row',
        gap: space.md,
        opacity: done ? 0.6 : 1,
      }}>
      {onToggle ? (
        <Press
          onPress={onToggle}
          haptic="tap"
          scale={0.85}
          hitSlop={10}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!done }}
          accessibilityLabel={`${hw.subject}: bajarildi`}
          style={{ width: 26, height: 26, borderRadius: 9, marginTop: 1, borderWidth: 1.5, borderColor: done ? c.ok : c.box, backgroundColor: done ? c.ok : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          {done ? <Icon name="check" size={15} color={onBoard ? colors.board : colors.sheet} /> : null}
        </Press>
      ) : null}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <T v="smallStrong" c={c.subject} style={{ flex: 1 }}>
            {showClass ? `${hw.className}, ` : ''}{hw.subject}
          </T>
          {onDelete ? (
            <Press onPress={onDelete} haptic="tap" hitSlop={10} accessibilityRole="button" accessibilityLabel="Vazifani o‘chirish">
              <Icon name="trash-2" size={16} color={c.faint} />
            </Press>
          ) : null}
        </View>
        <T v="bodyStrong" c={c.title} style={{ marginTop: 2, textDecorationLine: done ? 'line-through' : 'none' }}>{hw.title}</T>
        {hw.description ? <T c={c.sub} style={{ marginTop: 2 }}>{hw.description}</T> : null}
        {hw.file ? <Attachment file={hw.file} onBoard={onBoard} /> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.xs, marginTop: space.sm }}>
          <Icon name="clock" size={12} color={overdue ? c.bad : c.faint} />
          <T v="small" c={overdue ? c.bad : c.sub} style={{ flexShrink: 1 }}>
            Topshirish: {dueLabel(hw.dueDate).toLowerCase()}{hw.teacher ? `, ${hw.teacher}` : ''}
          </T>
        </View>
      </View>
    </View>
  );
}
