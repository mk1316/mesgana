import { useEffect, useRef } from 'react';
import { Appearance, AppState, AppStateStatus, Platform, useColorScheme } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { PostHogProvider } from 'posthog-react-native';
import { useFrameworkReady } from '@/hooks/useFrameworkReady';
import posthog, { trackFunnel } from '@/posthog/posthog';
import { useAppStore, whenStoreReady } from '@/store/appStore';
import * as SplashScreen from 'expo-splash-screen';

SplashScreen.preventAutoHideAsync();

SplashScreen.setOptions({
  fade: true,
  duration: 350,
});

export default function RootLayout() {
  useFrameworkReady();

  // Follow the theme picked in the app, not just the phone's
  const systemColorScheme = useColorScheme();
  const theme = useAppStore((state) => state.theme);
  const isDark = (theme || systemColorScheme) === 'dark';

  // Also for what the phone draws itself: messages such as "Reset?" and the keyboard
  useEffect(() => {
    if (Platform.OS !== 'web') Appearance.setColorScheme(theme);
  }, [theme]);

  const appState = useRef(AppState.currentState);
  const sessionStartTime = useRef(Date.now());
  const incrementAppOpens = useAppStore((state) => state.incrementAppOpens);

  useEffect(() => {
    // Wait for the saved language and theme, so the wrong ones never flash up.
    // The timer is there in case reading them ever fails.
    const hide = () => { SplashScreen.hideAsync(); };
    const stopWaiting = whenStoreReady(hide);
    const timer = setTimeout(hide, 3000);
    return () => {
      stopWaiting();
      clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    // Track app open and increment counter for review prompt
    const stopWaiting = whenStoreReady(incrementAppOpens);
    posthog.capture('app_opened', {
      platform: Platform.OS,
      platform_version: Platform.Version,
    });
    trackFunnel('APP_OPENED');

    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        // App came to foreground
        sessionStartTime.current = Date.now();
        posthog.capture('app_foregrounded', {
          platform: Platform.OS,
          previous_state: appState.current,
        });
      } else if (appState.current === 'active' && nextAppState.match(/inactive|background/)) {
        // App went to background
        const sessionDuration = Math.round((Date.now() - sessionStartTime.current) / 1000);
        posthog.capture('app_backgrounded', {
          platform: Platform.OS,
          next_state: nextAppState,
          session_duration_seconds: sessionDuration,
        });
      }
      appState.current = nextAppState;
    });

    return () => {
      stopWaiting();
      subscription.remove();
    };
  }, []);

  return (
    <PostHogProvider client={posthog}>
      {/* Every screen stays upright except the full-screen singing page */}
      <Stack screenOptions={{ headerShown: false, orientation: 'portrait_up' }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="hymn/[id]" />
        <Stack.Screen name="sing/[id]" options={{ orientation: 'landscape', animation: 'fade' }} />
        <Stack.Screen name="settings" />
        <Stack.Screen name="feedback" />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style={isDark ? 'light' : 'dark'} />
    </PostHogProvider>
  );
}
