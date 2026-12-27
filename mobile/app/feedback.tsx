import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  useWindowDimensions,
  View,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams } from 'expo-router';
import { CheckCircle2, ChevronLeft } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppButton from '@/components/common/AppButton';
import AppTextInput from '@/components/common/AppTextInput';
import { allHymns } from '@/data/hymns';
import { posthog, trackScreen } from '@/posthog/posthog';
import { useAppStore } from '@/store/appStore';
import { getColors } from '@/utils/colors';
import {
  FEEDBACK_TYPES,
  feedbackMailUrl,
  MAX_MESSAGE_LENGTH,
  submitFeedback,
  SUPPORT_EMAIL,
  type FeedbackType,
} from '@/utils/feedback';
import { goBack } from '@/utils/goBack';
import { firstParam, hymnNumberParam } from '@/utils/navigation';

const appVersion: string = require('@/app.json').expo.version;

const deviceName = () => {
  const constants = Platform.constants as { Model?: string; Release?: string };
  return Platform.OS === 'android'
    ? `Android ${constants.Release ?? Platform.Version}, ${constants.Model ?? 'unknown'}`
    : `iOS ${Platform.Version}`;
};

const STRINGS = {
  english: {
    title: 'Send Feedback',
    back: 'Back',
    about: 'What is it about?',
    types: { problem: 'Problem', suggestion: 'Suggestion', lyrics: 'Wrong lyrics', missing_hymn: 'Missing hymn' },
    hymnNumber: 'Hymn number',
    message: 'Your message (required)',
    prompts: {
      problem: 'What happened, and what were you doing?',
      suggestion: 'What would make Mesgana better?',
      lyrics: 'Which verse or word is wrong, and what should it say?',
      missing_hymn: 'Which hymn is missing? A title or first line helps.',
    },
    noLyrics: { type: 'Missing lyrics', prompt: 'If you know the words, type them here, or tell us where to find them.' },
    contact: 'Phone or email (optional)',
    contactHint: 'Without this, we can\'t reply to you.',
    included: 'Your app version and phone model are sent too.',
    send: 'Send',
    failed: 'Your message was not sent. Check your internet and try again, or send it by email.',
    email: 'Send by email instead',
    noEmail: 'No email app found',
    noEmailBody: `You can write to us at ${SUPPORT_EMAIL}`,
    copy: 'Copy address',
    close: 'Close',
    thanks: 'Thank you!',
    thanksBody: 'Your message was sent. It helps make Mesgana better.',
    done: 'Done',
  },
  amharic: {
    title: 'አስተያየት ይስጡ',
    back: 'ይመለሱ',
    about: 'ስለ ምንድን ነው?',
    types: { problem: 'ችግር', suggestion: 'ሐሳብ', lyrics: 'የግጥም ስህተት', missing_hymn: 'የጎደለ መዝሙር' },
    hymnNumber: 'የመዝሙር ቁጥር',
    message: 'መልእክትዎ (ግዴታ)',
    prompts: {
      problem: 'ምን ተፈጠረ? ምን እያደረጉ ነበር?',
      suggestion: 'መስጋናን ምን ያሻሽለዋል?',
      lyrics: 'የትኛው ቁጥር ወይም ቃል ተሳስቷል? ትክክለኛው ምንድን ነው?',
      missing_hymn: 'የትኛው መዝሙር ጎደለ? ርዕሱን ወይም የመጀመሪያውን መስመር ይጻፉ።',
    },
    noLyrics: { type: 'የጎደለ ግጥም', prompt: 'ግጥሙን ካወቁት እዚህ ይጻፉልን፣ ወይም የት እንደሚገኝ ይንገሩን።' },
    contact: 'ስልክ ወይም ኢሜይል (ግዴታ አይደለም)',
    contactHint: 'ይህን ካላስገቡ መልስ ልንሰጥዎ አንችልም።',
    included: 'የመተግበሪያው ስሪት እና የስልክዎ ሞዴል አብረው ይላካሉ።',
    send: 'ይላኩ',
    failed: 'መልእክትዎ አልተላከም። ኢንተርኔትዎን አረጋግጠው እንደገና ይሞክሩ፣ ወይም በኢሜይል ይላኩ።',
    email: 'በኢሜይል ይላኩ',
    noEmail: 'የኢሜይል መተግበሪያ አልተገኘም',
    noEmailBody: `በዚህ አድራሻ ይጻፉልን፦ ${SUPPORT_EMAIL}`,
    copy: 'አድራሻውን ይቅዱ',
    close: 'ይዝጉ',
    thanks: 'እናመሰግናለን!',
    thanksBody: 'መልእክትዎ ተልኳል። መስጋናን ለማሻሻል ይረዳናል።',
    done: 'እሺ',
  },
};

// Kept while the app is open, so leaving the form by mistake loses nothing
let draft = { message: '', contact: '' };

export default function FeedbackScreen() {
  const params = useLocalSearchParams<{ type?: string | string[]; hymn?: string | string[] }>();
  const insets = useSafeAreaInsets();
  const systemColorScheme = useColorScheme();
  const language = useAppStore((state) => state.language);
  const theme = useAppStore((state) => state.theme);
  const isDark = (theme || systemColorScheme) === 'dark';
  const { fontScale } = useWindowDimensions();
  const styles = createStyles(isDark, fontScale > 1.4);
  const colors = getColors(isDark);
  const t = STRINGS[language];

  const [type, setType] = useState<FeedbackType>(
    FEEDBACK_TYPES.find((option) => option === firstParam(params.type)) ?? 'problem'
  );
  const [hymnNumber, setHymnNumber] = useState(hymnNumberParam(params.hymn));
  const [message, setMessage] = useState(draft.message);
  const [contact, setContact] = useState(draft.contact);
  const [status, setStatus] = useState<'editing' | 'sending' | 'failed' | 'sent'>('editing');

  useEffect(() => {
    trackScreen('Feedback');
  }, []);

  useEffect(() => {
    draft = status === 'sent' ? { message: '', contact: '' } : { message, contact };
  }, [message, contact, status]);

  const asksForHymn = type === 'lyrics' || type === 'missing_hymn';
  // The server knows this as "lyrics"; only what the screen says differs
  const lacksLyrics = type === 'lyrics' && allHymns.some((h) => h.id === hymnNumber && h.verses.length === 0);
  const prompt = lacksLyrics ? t.noLyrics.prompt : t.prompts[type];
  const typeLabel = (option: FeedbackType) =>
    option === 'lyrics' && lacksLyrics ? t.noLyrics.type : t.types[option];
  const hasMessage = message.trim() !== '';
  // What is being sent must stay what the screen shows
  const isSending = status === 'sending';
  const canEmail = hasMessage && !isSending;
  const feedback = {
    type,
    message: message.trim(),
    contact: contact.trim() || undefined,
    hymnNumber: (asksForHymn && hymnNumber.trim()) || undefined,
    appVersion,
    device: deviceName(),
  };

  const send = async () => {
    setStatus('sending');
    const sent = await submitFeedback(feedback);
    setStatus(sent ? 'sent' : 'failed');
    // Android reads the live regions below; iOS has none
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibility(sent ? `${t.thanks} ${t.thanksBody}` : t.failed);
    }
    // The message itself never goes to analytics
    posthog.capture(sent ? 'feedback_sent' : 'feedback_failed', { feedback_type: type });
  };

  const sendByEmail = async () => {
    try {
      // Don't ask canOpenURL first: Android answers "no" for email even when Gmail is installed
      await Linking.openURL(feedbackMailUrl(feedback));
    } catch {
      Alert.alert(t.noEmail, t.noEmailBody, [
        { text: t.copy, onPress: () => Clipboard.setStringAsync(SUPPORT_EMAIL) },
        { text: t.close, style: 'cancel' },
      ]);
    }
  };

  const header = (
    <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
      <TouchableOpacity
        style={styles.backButton}
        onPress={goBack}
        accessibilityRole="button"
        accessibilityLabel={t.back}
      >
        <ChevronLeft size={24} color={colors.text} />
      </TouchableOpacity>
      <Text style={styles.headerTitle} accessibilityRole="header">{t.title}</Text>
    </View>
  );

  if (status === 'sent') {
    return (
      <View style={styles.container}>
        {header}
        <View style={styles.sent} accessibilityLiveRegion="polite">
          <CheckCircle2 size={56} color={colors.accent} />
          <Text style={styles.sentTitle}>{t.thanks}</Text>
          <Text style={styles.sentBody}>{t.thanksBody}</Text>
          <AppButton label={t.done} variant="primary" size="lg" fullWidth onPress={goBack} />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
      {header}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.label}>{t.about}</Text>
        <View style={styles.types} accessibilityRole="radiogroup">
          {FEEDBACK_TYPES.map((option) => {
            const isSelected = option === type;
            return (
              <TouchableOpacity
                key={option}
                style={[styles.type, isSelected && styles.typeSelected]}
                onPress={() => setType(option)}
                disabled={isSending}
                accessibilityRole="radio"
                accessibilityLabel={typeLabel(option)}
                accessibilityState={{ checked: isSelected, disabled: isSending }}
              >
                <Text style={[styles.typeText, isSelected && styles.typeTextSelected]}>{typeLabel(option)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {asksForHymn && (
          <>
            <Text style={styles.label}>{t.hymnNumber}</Text>
            <AppTextInput
              isDark={isDark}
              style={[styles.input, styles.numberInput]}
              value={hymnNumber}
              editable={!isSending}
              onChangeText={(text) => setHymnNumber(text.replace(/\D/g, ''))}
              keyboardType="number-pad"
              maxLength={3}
              accessibilityLabel={t.hymnNumber}
            />
          </>
        )}

        <Text style={[styles.label, styles.labelWithPrompt]}>{t.message}</Text>
        <Text style={styles.prompt}>{prompt}</Text>
        <AppTextInput
          isDark={isDark}
          style={[styles.input, styles.messageInput]}
          value={message}
          editable={!isSending}
          onChangeText={setMessage}
          multiline
          textAlignVertical="top"
          maxLength={MAX_MESSAGE_LENGTH}
          accessibilityLabel={t.message}
          accessibilityHint={prompt}
        />
        {message.length >= MAX_MESSAGE_LENGTH * 0.9 && (
          <Text style={styles.count} accessibilityLiveRegion="polite">
            {message.length} / {MAX_MESSAGE_LENGTH}
          </Text>
        )}

        <Text style={styles.label}>{t.contact}</Text>
        <AppTextInput
          isDark={isDark}
          style={styles.input}
          value={contact}
          editable={!isSending}
          onChangeText={setContact}
          autoCapitalize="none"
          autoCorrect={false}
          maxLength={200}
          accessibilityLabel={t.contact}
        />
        <Text style={styles.hint}>{t.contactHint} {t.included}</Text>

        {status === 'failed' && (
          <Text style={styles.error} accessibilityLiveRegion="assertive">{t.failed}</Text>
        )}

        <AppButton
          label={t.send}
          variant="primary"
          size="lg"
          fullWidth
          loading={isSending}
          disabled={!hasMessage}
          onPress={send}
        />
        <TouchableOpacity
          style={styles.emailLink}
          onPress={sendByEmail}
          disabled={!canEmail}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canEmail }}
        >
          <Text style={[styles.emailText, !canEmail && styles.emailTextDisabled]}>{t.email}</Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const createStyles = (isDark: boolean, isLargeText: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 12 },
    backButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginRight: 4 },
    headerTitle: { fontSize: 20, fontWeight: '700', color: colors.text },
    content: { paddingHorizontal: 20 },
    label: { fontSize: 15, fontWeight: '600', color: colors.text, marginBottom: 8 },
    types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
    type: {
      flexBasis: isLargeText ? '100%' : '48%',
      flexGrow: 1,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    typeSelected: { backgroundColor: colors.accentFill, borderColor: colors.accentFill },
    typeText: { fontSize: 15, fontWeight: '600', color: colors.text },
    typeTextSelected: { color: colors.onAccent },
    input: {
      minHeight: 48,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.strongBorder,
      backgroundColor: colors.card,
      color: colors.text,
      fontSize: 16,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 20,
    },
    numberInput: { minWidth: 110, alignSelf: 'flex-start' },
    // A long message scrolls inside its box, so the counter and Send stay near
    messageInput: { minHeight: 140, maxHeight: 260 },
    prompt: { fontSize: 15, lineHeight: 21, color: colors.secondary, marginBottom: 8 },
    labelWithPrompt: { marginBottom: 2 },
    hint: { fontSize: 14, lineHeight: 20, color: colors.secondary, marginTop: -12, marginBottom: 20 },
    count: { fontSize: 14, color: colors.secondary, textAlign: 'right', marginTop: -14, marginBottom: 20 },
    error: {
      fontSize: 15,
      lineHeight: 21,
      color: colors.errorText,
      backgroundColor: colors.errorFill,
      borderRadius: 10,
      padding: 14,
      marginBottom: 16,
    },
    emailLink: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    emailText: { fontSize: 15, textDecorationLine: 'underline', color: colors.accentText },
    emailTextDisabled: { color: colors.disabledText, textDecorationLine: 'none' },
    sent: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: 32, paddingBottom: 120 },
    sentTitle: { fontSize: 24, fontWeight: '700', color: colors.text },
    sentBody: { fontSize: 16, lineHeight: 23, textAlign: 'center', color: colors.softText, marginBottom: 12 },
  });
};
