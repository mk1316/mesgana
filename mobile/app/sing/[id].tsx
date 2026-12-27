import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import KeepAwake from '@/components/common/KeepAwake';
import SingPage from '@/components/common/SingPage';
import { allHymns } from '@/data/hymns';
import { trackScreen } from '@/posthog/posthog';
import { useAppStore } from '@/store/appStore';
import { getColors } from '@/utils/colors';
import { contentLanguageOf, hymnTitle, sungOrder, verseText } from '@/utils/hymnText';
import { firstParam } from '@/utils/navigation';

/** One verse or chorus at a time, sideways and as large as fits. */
export default function SingScreen() {
  const isFocused = useIsFocused();
  const id = firstParam(useLocalSearchParams<{ id: string | string[] }>().id);
  const { language, theme } = useAppStore();
  const systemColorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const isDark = (theme || systemColorScheme) === 'dark';
  const colors = getColors(isDark);
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const amharic = language === 'amharic';

  const hymn = allHymns.find((h) => h.id === id);
  const parts = useMemo(() => (hymn ? sungOrder(hymn) : []), [hymn]);
  const [index, setIndex] = useState(0);
  const [area, setArea] = useState({ width: 0, height: 0 });
  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    if (hymn) trackScreen('Sing', { hymn_id: hymn.id });
  }, [hymn]);

  // The hymn page also says so when there is no such hymn
  if (!hymn || parts.length === 0) return <Redirect href={`/hymn/${encodeURIComponent(id)}`} />;

  const contentLanguage = contentLanguageOf(hymn, language);
  const goTo = (next: number) => {
    setIndex(next);
    listRef.current?.scrollToIndex({ index: next, animated: true });
  };
  const part = parts[index];
  const partLabel =
    part.number === null ? (amharic ? 'አዝማች' : 'Chorus') : `${amharic ? 'ቁጥር' : 'Verse'} ${part.number}`;
  const isFirst = index === 0;
  const isLast = index === parts.length - 1;

  return (
    <View
      style={[
        styles.container,
        { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      <StatusBar hidden />
      {isFocused && <KeepAwake />}
      <View style={styles.bar}>
        <TouchableOpacity
          style={styles.button}
          onPress={() => (router.canGoBack() ? router.back() : router.replace(`/hymn/${hymn.id}`))}
          accessibilityRole="button"
          accessibilityLabel={amharic ? 'ሙሉ ስክሪኑን ይዝጉ' : 'Close full screen'}
        >
          <X size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.title} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          <Text style={styles.number}>{hymn.id}</Text>
          {'  '}{hymnTitle(hymn, contentLanguage)}
        </Text>
        <Text style={styles.part} maxFontSizeMultiplier={1.3} accessibilityLiveRegion="polite">{partLabel}</Text>
        <TouchableOpacity
          style={[styles.button, isFirst && styles.disabled]}
          disabled={isFirst}
          onPress={() => goTo(index - 1)}
          accessibilityRole="button"
          accessibilityLabel={amharic ? 'ያለፈው ክፍል' : 'Previous part'}
        >
          <ChevronLeft size={28} color={colors.text} />
        </TouchableOpacity>
        <Text
          style={styles.position}
          maxFontSizeMultiplier={1.3}
          accessibilityLabel={amharic ? `${index + 1} ከ${parts.length}` : `${index + 1} of ${parts.length}`}
        >
          {index + 1} / {parts.length}
        </Text>
        <TouchableOpacity
          style={[styles.button, isLast && styles.disabled]}
          disabled={isLast}
          onPress={() => goTo(index + 1)}
          accessibilityRole="button"
          accessibilityLabel={amharic ? 'ቀጣዩ ክፍል' : 'Next part'}
        >
          <ChevronRight size={28} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View
        style={styles.pages}
        onLayout={({ nativeEvent: { layout } }) => setArea({ width: layout.width, height: layout.height })}
      >
        {area.width > 0 && (
          <FlatList
            // Turning the phone changes the page width: start again on the same verse
            key={area.width}
            ref={listRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            data={parts}
            keyExtractor={(_, i) => String(i)}
            initialScrollIndex={index}
            getItemLayout={(_, i) => ({ length: area.width, offset: area.width * i, index: i })}
            initialNumToRender={2}
            windowSize={5}
            onMomentumScrollEnd={({ nativeEvent }) =>
              setIndex(Math.max(0, Math.min(parts.length - 1, Math.round(nativeEvent.contentOffset.x / area.width))))
            }
            renderItem={({ item }) => (
              <SingPage
                text={verseText(item.verse, contentLanguage)}
                isChorus={item.verse.type === 'chorus'}
                isDark={isDark}
                width={area.width}
                height={area.height}
              />
            )}
          />
        )}
      </View>
    </View>
  );
}

const createStyles = (isDark: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    bar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8 },
    button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    disabled: { opacity: 0.3 },
    title: { flex: 1, fontSize: 17, color: colors.secondary },
    number: { fontWeight: '700', color: colors.text },
    part: { fontSize: 17, fontWeight: '700', color: colors.accentText, marginLeft: 12 },
    position: { minWidth: 52, textAlign: 'center', fontSize: 17, color: colors.text, fontVariant: ['tabular-nums'] },
    pages: { flex: 1 },
  });
};
