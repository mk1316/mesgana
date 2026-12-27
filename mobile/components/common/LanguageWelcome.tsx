import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useAppStore, type Language } from '@/store/appStore';
import posthog from '@/posthog/posthog';
import { getColors } from '@/utils/colors';

const OPTIONS: { value: Language; label: string }[] = [
  { value: 'amharic', label: 'አማርኛ' },
  { value: 'english', label: 'English' },
];

/** Shown on a new install, and once to people updating in English, so nobody has to find Settings in a language they can't read. */
export default function LanguageWelcome({ isDark }: { isDark: boolean }) {
  const setLanguage = useAppStore((state) => state.setLanguage);
  const insets = useSafeAreaInsets();
  const styles = createStyles(isDark);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}
    >
      <Image
        source={
          isDark
            ? require('@/assets/images/splash-icon-light.png')
            : require('@/assets/images/splash-icon-dark.png')
        }
        style={styles.logo}
        resizeMode="contain"
        accessible={false}
      />
      <Text style={styles.name} accessibilityRole="header">መስጋና · Mesgana</Text>
      <Text style={styles.question}>ቋንቋ ይምረጡ{'\n'}Choose your language</Text>
      {OPTIONS.map(({ value, label }) => (
        <TouchableOpacity
          key={value}
          style={styles.button}
          onPress={async () => {
            await Haptics.selectionAsync();
            setLanguage(value);
            posthog.capture('first_language_chosen', { language: value });
          }}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>{label}</Text>
        </TouchableOpacity>
      ))}
      <Text style={styles.note}>በቅንብሮች ውስጥ መቀየር ይችላሉ{'\n'}You can change this in Settings</Text>
    </ScrollView>
  );
}

const createStyles = (isDark: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32, gap: 12 },
    logo: { width: 140, height: 140, alignSelf: 'center' },
    name: { fontSize: 26, fontWeight: '700', textAlign: 'center', color: colors.text },
    question: { fontSize: 17, lineHeight: 26, textAlign: 'center', color: colors.text, marginBottom: 12 },
    button: {
      minHeight: 56,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 12,
      backgroundColor: colors.accentFill,
    },
    buttonText: { fontSize: 20, fontWeight: '700', color: colors.onAccent },
    note: { fontSize: 14, lineHeight: 21, textAlign: 'center', color: colors.secondary, marginTop: 8 },
  });
};
