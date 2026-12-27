import React from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { usePostHog } from 'posthog-react-native';
import { DEFAULT_SETTINGS, useAppStore } from '@/store/appStore';
import { getColors } from '@/utils/colors';
import { TEXT_SIZES, textSizeIndex } from '@/utils/textSize';

/** A− / A+ buttons for the lyrics size. Used in Settings and on the hymn page. */
export default function TextSizeStepper({ isDark }: { isDark: boolean }) {
  const posthog = usePostHog();
  const { language, fontSize, setFontSize } = useAppStore();
  const styles = createStyles(isDark);
  const index = textSizeIndex(fontSize);
  const amharic = language === 'amharic';
  const position = (at: number) => (amharic ? `${at + 1} ከ ${TEXT_SIZES.length}` : `${at + 1} of ${TEXT_SIZES.length}`);
  const spokenPosition = (at: number) => `${amharic ? 'የጽሑፍ መጠን' : 'Text size'} ${position(at)}`;

  const step = async (change: 1 | -1) => {
    await Haptics.selectionAsync();
    const size = TEXT_SIZES[index + change];
    setFontSize(size);
    // Android reads the live region below; iOS has none
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(spokenPosition(index + change));
    posthog.capture('settings_changed', {
      setting_type: 'font_size',
      previous_value: fontSize,
      new_value: size,
      changed_from_default: fontSize !== DEFAULT_SETTINGS.fontSize,
      is_increase: size > fontSize,
    });
  };

  const button = (change: 1 | -1, text: string, textSize: number, label: string) => {
    const disabled = TEXT_SIZES[index + change] === undefined;
    return (
      <TouchableOpacity
        style={[styles.button, disabled && styles.disabled]}
        disabled={disabled}
        onPress={() => step(change)}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled }}
      >
        <Text style={[styles.buttonText, { fontSize: textSize }]} maxFontSizeMultiplier={1.3}>{text}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.stepper}>
      {button(-1, 'A−', 15, amharic ? 'ጽሑፉን ያሳንሱ' : 'Smaller text')}
      <View style={styles.position}>
        <View style={styles.bars}>
          {TEXT_SIZES.map((size, i) => (
            <View key={size} style={[styles.bar, i <= index && styles.barActive]} />
          ))}
        </View>
        <Text style={styles.positionText} accessibilityLabel={spokenPosition(index)} accessibilityLiveRegion="polite">
          {position(index)}
        </Text>
      </View>
      {button(1, 'A+', 21, amharic ? 'ጽሑፉን ያሳድጉ' : 'Larger text')}
    </View>
  );
}

const createStyles = (isDark: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    stepper: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    button: {
      width: 60,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
      backgroundColor: colors.subtle,
    },
    disabled: { opacity: 0.4 },
    buttonText: { fontWeight: '700', color: colors.text },
    position: { flex: 1, gap: 6 },
    positionText: { fontSize: 14, textAlign: 'center', color: colors.secondary },
    bars: { flexDirection: 'row', gap: 6 },
    bar: { flex: 1, height: 6, borderRadius: 3, backgroundColor: isDark ? '#505050' : '#E0D6C3' },
    barActive: { backgroundColor: colors.accent },
  });
};
