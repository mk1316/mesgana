import React from 'react';
import * as Haptics from 'expo-haptics';
import { usePostHog } from 'posthog-react-native';
import { SegmentedControl } from '@/components/settings/SettingsGroup';
import { useAppStore, type Theme } from '@/store/appStore';

const STRINGS = {
  english: { theme: 'Theme', light: 'Light', dark: 'Dark', system: 'System' },
  amharic: { theme: 'ገጽታ', light: 'ብርሃን', dark: 'ጨለማ', system: 'ስርዓት' },
};

/** Light / Dark / System. Used in Settings and on the hymn page. */
export default function ThemeControl({ isDark }: { isDark: boolean }) {
  const posthog = usePostHog();
  const { language, theme, setTheme } = useAppStore();
  const t = STRINGS[language];

  const select = async (newTheme: Theme) => {
    await Haptics.selectionAsync();
    setTheme(newTheme);
    posthog.capture('settings_changed', {
      setting_type: 'theme',
      previous_value: theme || 'system',
      new_value: newTheme || 'system',
      switched_to_dark: newTheme === 'dark',
      switched_to_light: newTheme === 'light',
      switched_to_system: newTheme === null,
    });
  };

  return (
    <SegmentedControl<Theme>
      label={t.theme}
      isDark={isDark}
      selected={theme}
      onSelect={select}
      options={[
        { value: 'light', label: t.light },
        { value: 'dark', label: t.dark },
        { value: null, label: t.system },
      ]}
    />
  );
}
