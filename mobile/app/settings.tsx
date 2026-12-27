import React, { useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  useColorScheme,
  useWindowDimensions,
  Share,
  Alert,
  ScrollView,
} from 'react-native';
import { ChevronLeft, Info, MessageCircle, Music, RotateCcw, Share as ShareIcon, Shield, Star } from 'lucide-react-native';
import { usePostHog } from 'posthog-react-native';
import { trackScreen, trackError } from '@/posthog/posthog';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import TextSizeStepper from '@/components/common/TextSizeStepper';
import ThemeControl from '@/components/common/ThemeControl';
import { SegmentedControl, SettingsGroup, SettingsRow } from '@/components/settings/SettingsGroup';
import { DEFAULT_SETTINGS, useAppStore } from '@/store/appStore';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getColors } from '@/utils/colors';
import { goBack } from '@/utils/goBack';
import { TEXT_SIZES } from '@/utils/textSize';
import { appShareMessage } from '@/utils/share';
import { openStoreReviewPage } from '@/utils/storeReview';

// Import version directly
const appConfig = require('@/app.json');
const appVersion = appConfig.expo.version;

const LARGEST_LINE = TEXT_SIZES[TEXT_SIZES.length - 1] * 1.6;

const PRIVACY_URL = 'https://www.mesgana.com/privacy';

const STRINGS = {
  english: {
    title: 'Settings',
    back: 'Back',
    reading: 'Reading',
    textSize: 'Text size',
    theme: 'Theme',
    language: 'Language',
    help: 'Help and feedback',
    feedback: 'Send feedback',
    missingHymn: 'Report a missing hymn',
    share: 'Share',
    shareApp: 'Share Mesgana',
    rate: 'Rate the app',
    about: 'About',
    privacy: 'Privacy policy',
    version: 'Version',
    reset: 'Reset text size and theme',
    resetTitle: 'Reset text size and theme?',
    resetBody: 'Your language and favorites stay as they are.',
    cancel: 'Cancel',
    confirm: 'Reset',
    shareFailed: 'Could not share. Please try again.',
  },
  amharic: {
    title: 'ቅንብሮች',
    back: 'ይመለሱ',
    reading: 'ንባብ',
    textSize: 'የጽሑፍ መጠን',
    theme: 'ገጽታ',
    language: 'ቋንቋ',
    help: 'እገዛ እና አስተያየት',
    feedback: 'አስተያየት ይስጡ',
    missingHymn: 'የጎደለ መዝሙር ያሳውቁ',
    share: 'ያጋሩ',
    shareApp: 'መስጋናን ያጋሩ',
    rate: 'ለመተግበሪያው ደረጃ ይስጡ',
    about: 'ስለ መተግበሪያው',
    privacy: 'የግላዊነት መመሪያ',
    version: 'ስሪት',
    reset: 'የጽሑፍ መጠን እና ገጽታ ይመልሱ',
    resetTitle: 'የጽሑፍ መጠን እና ገጽታ ወደ ነባሩ ይመለስ?',
    resetBody: 'ቋንቋዎ እና ተወዳጆችዎ አይቀየሩም።',
    cancel: 'ይሰርዙ',
    confirm: 'ይመልሱ',
    shareFailed: 'ማጋራት አልተቻለም። እንደገና ይሞክሩ።',
  },
};

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const systemColorScheme = useColorScheme();
  const posthog = usePostHog();
  const { language, theme, setLanguage, setTheme, fontSize, setFontSize } = useAppStore();

  // Use app theme if set, otherwise fall back to system theme
  const isDark = (theme || systemColorScheme) === 'dark';
  const { fontScale } = useWindowDimensions();
  const styles = createStyles(isDark, fontScale);
  const colors = getColors(isDark);
  const t = STRINGS[language];

  // Track screen view
  useEffect(() => {
    trackScreen('Settings');
  }, []);

  const handleLanguageChange = async (newLanguage: 'english' | 'amharic') => {
    const previousLanguage = language;
    await Haptics.selectionAsync();
    setLanguage(newLanguage);
    posthog.capture('settings_changed', {
      setting_type: 'language',
      previous_value: previousLanguage,
      new_value: newLanguage,
      switched_to_amharic: newLanguage === 'amharic',
      switched_to_english: newLanguage === 'english',
    });
  };

  const handleShare = async () => {
    try {
      const result = await Share.share({
        message: appShareMessage(language),
        title: 'Mesgana',
      });

      posthog.capture('share_initiated', {
        share_type: 'app_promotion',
        source: 'settings_screen',
        share_action: result.action,
        was_shared: result.action === Share.sharedAction,
        was_dismissed: result.action === Share.dismissedAction,
      });
    } catch (error) {
      Alert.alert(t.shareFailed);
      trackError('share_failed', error as Error, { source: 'settings_screen' });
    }
  };

  const resetDisplay = () => {
    Alert.alert(t.resetTitle, t.resetBody, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.confirm,
        style: 'destructive',
        onPress: () => {
          setTheme(DEFAULT_SETTINGS.theme);
          setFontSize(DEFAULT_SETTINGS.fontSize);
        },
      },
    ]);
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          style={styles.backButton}
          accessibilityRole="button"
          accessibilityLabel={t.back}
          onPress={goBack}
        >
          <ChevronLeft size={24} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} accessibilityRole="header">{t.title}</Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24 }}
      >
        <SettingsGroup title={t.reading} isDark={isDark}>
          <View style={styles.block}>
            <Text style={styles.blockLabel}>{t.textSize}</Text>
            <View style={styles.previewBox}>
              <Text style={[styles.preview, { fontSize, lineHeight: fontSize * 1.6 }]}>
                አምላካችን አመስግኑ
              </Text>
            </View>
            <TextSizeStepper isDark={isDark} />
          </View>
          <View style={styles.block}>
            <Text style={styles.blockLabel}>{t.theme}</Text>
            <ThemeControl isDark={isDark} />
          </View>
          <SettingsRow label={t.reset} icon={RotateCcw} isDark={isDark} onPress={resetDisplay} />
        </SettingsGroup>

        <SettingsGroup title={t.language} isDark={isDark}>
          <View style={styles.block}>
            <SegmentedControl
              label={t.language}
              isDark={isDark}
              selected={language}
              onSelect={handleLanguageChange}
              options={[
                { value: 'amharic', label: 'አማርኛ' },
                { value: 'english', label: 'English' },
              ]}
            />
          </View>
        </SettingsGroup>

        <SettingsGroup title={t.help} isDark={isDark}>
          <SettingsRow label={t.feedback} icon={MessageCircle} isDark={isDark} onPress={() => router.push('/feedback')} />
          <SettingsRow
            label={t.missingHymn}
            icon={Music}
            isDark={isDark}
            onPress={() => router.push('/feedback?type=missing_hymn')}
          />
        </SettingsGroup>

        <SettingsGroup title={t.share} isDark={isDark}>
          <SettingsRow label={t.shareApp} icon={ShareIcon} isDark={isDark} onPress={handleShare} />
          <SettingsRow label={t.rate} icon={Star} isDark={isDark} onPress={openStoreReviewPage} />
        </SettingsGroup>

        <SettingsGroup title={t.about} isDark={isDark}>
          <SettingsRow label={t.privacy} icon={Shield} isDark={isDark} onPress={() => openBrowserAsync(PRIVACY_URL)} />
          <SettingsRow label={t.version} icon={Info} isDark={isDark} value={appVersion} />
        </SettingsGroup>
      </ScrollView>
    </View>
  );
}

const createStyles = (isDark: boolean, fontScale: number) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 12 },
    backButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
    headerTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
    block: { padding: 16 },
    blockLabel: { fontSize: 16, color: colors.text, marginBottom: 10 },
    // Tall enough for the largest size, so the buttons don't move while tapping
    previewBox: { minHeight: LARGEST_LINE * fontScale, justifyContent: 'center', marginBottom: 8 },
    preview: { color: colors.text, textAlign: 'center' },
  });
};
