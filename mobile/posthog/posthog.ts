import { PostHog } from 'posthog-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const POSTHOG_API_KEY = 'phc_gUrsdXypX3RSgkQlPxm7YtcC1OztiDay8ev9HRNSCjd';
// The other address is for checking what a test build sends
const POSTHOG_HOST = process.env.EXPO_PUBLIC_ANALYTICS_HOST || 'https://app.posthog.com';

// Custom storage using AsyncStorage to avoid expo-file-system deprecation issues
const customStorage = {
  getItem: async (key: string) => {
    return AsyncStorage.getItem(key);
  },
  setItem: async (key: string, value: string) => {
    return AsyncStorage.setItem(key, value);
  },
};

// Keep development and test runs out of the production analytics
const ANALYTICS_DISABLED = __DEV__ || process.env.EXPO_PUBLIC_DISABLE_ANALYTICS === '1';

export const posthog = new PostHog(POSTHOG_API_KEY, {
  host: POSTHOG_HOST,
  disabled: ANALYTICS_DISABLED,
  customStorage,
  captureAppLifecycleEvents: true,
  // Report crashes, both in the app's own code and in the phone's. These also need
  // "Enable exception autocapture" to be on in PostHog's error tracking settings.
  errorTracking: {
    autocapture: { uncaughtExceptions: true, unhandledRejections: true, nativeCrashes: true },
  },
  flushAt: 20, // Default batch size for production
});

// Sent with every event, to tell whether a release fixed something
posthog.register({ app_version: Constants.expoConfig?.version ?? 'unknown' });

// Register persistent user properties (language, theme, etc.)
export const registerUserProperties = (properties: Record<string, any>) => {
  posthog.register(properties);
};

// Track screen views
export const trackScreen = (screenName: string, properties?: Record<string, any>) => {
  posthog.screen(screenName, properties);
};

// Report a problem the app carried on from, next to the crashes in PostHog's error tracking
export const trackError = (
  errorType: string,
  error: Error | string,
  context?: Record<string, any>
) => {
  posthog.captureException(error instanceof Error ? error : new Error(String(error)), {
    error_type: errorType,
    ...context,
  });
};

// Funnel events for tracking user journey
export const FunnelEvents = {
  APP_OPENED: 'funnel_app_opened',
  HYMN_SEARCHED: 'funnel_hymn_searched',
  HYMN_VIEWED: 'funnel_hymn_viewed',
  AUDIO_PLAYED: 'funnel_audio_played',
  HYMN_FAVORITED: 'funnel_hymn_favorited',
} as const;

export const trackFunnel = (event: keyof typeof FunnelEvents, properties?: Record<string, any>) => {
  posthog.capture(FunnelEvents[event], properties);
};

export default posthog;