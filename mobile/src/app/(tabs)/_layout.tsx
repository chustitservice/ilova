import { Tabs } from 'expo-router/tabs';

import { TabBar } from '@/components/TabBar';
import { colors } from '@/theme/tokens';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.paper } }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="davomat" />
      <Tabs.Screen name="menyu" />
      <Tabs.Screen name="baholar" />
      <Tabs.Screen name="vazifa" />
      <Tabs.Screen name="jadval" />
    </Tabs>
  );
}
