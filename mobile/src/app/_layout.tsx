import { GolosText_400Regular, GolosText_500Medium, GolosText_600SemiBold, GolosText_700Bold } from '@expo-google-fonts/golos-text';
import { Geologica_300Light, Geologica_500Medium, Geologica_600SemiBold, Geologica_700Bold, useFonts } from '@expo-google-fonts/geologica';
import { Stack } from 'expo-router/stack';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { PushProvider } from '@/lib/push';
import { SessionProvider, useSession } from '@/store/session';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

function RootStack() {
  const { ready, token, role } = useSession();
  const [fontsLoaded] = useFonts({
    Geologica_300Light, Geologica_500Medium, Geologica_600SemiBold, Geologica_700Bold,
    GolosText_400Regular, GolosText_500Medium, GolosText_600SemiBold, GolosText_700Bold,
  });
  const loaded = ready && fontsLoaded;

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync();
  }, [loaded]);

  if (!loaded) return null;

  return (
    <>
      {/* Kirish ekrani tepasi to'q yashil — soat va batareya oq bo'lsin */}
      <StatusBar style={token ? 'dark' : 'light'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}>
        <Stack.Protected guard={!!token && role === 'parent'}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="profil" options={{ presentation: 'modal' }} />
          <Stack.Screen name="xabarlar" />
        </Stack.Protected>
        <Stack.Protected guard={!!token && role === 'teacher'}>
          <Stack.Screen name="oqituvchi" />
          <Stack.Screen name="yangi-vazifa" options={{ presentation: 'modal' }} />
        </Stack.Protected>
        <Stack.Protected guard={!token}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <KeyboardProvider>
        <SessionProvider>
          <PushProvider>
            <RootStack />
          </PushProvider>
        </SessionProvider>
      </KeyboardProvider>
    </SafeAreaProvider>
  );
}
