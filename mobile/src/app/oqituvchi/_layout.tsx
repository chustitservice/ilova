import { Tabs } from 'expo-router/tabs';

import { TabBar, type TabMeta } from '@/components/TabBar';
import { colors } from '@/theme/tokens';

const TEACHER_TABS: TabMeta = {
  index: { label: 'Jadval', icon: 'calendar' },
  davomat: { label: 'Davomat', icon: 'log-in' },
  baho: { label: 'Baho qo‘yish', icon: 'award' },
  vazifa: { label: 'Vazifalar', icon: 'edit-3' },
  profil: { label: 'Profil', icon: 'user' },
};

export default function TeacherLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} tabs={TEACHER_TABS} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.paper } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="davomat" />
      <Tabs.Screen name="baho" />
      <Tabs.Screen name="vazifa" />
      <Tabs.Screen name="profil" />
    </Tabs>
  );
}
