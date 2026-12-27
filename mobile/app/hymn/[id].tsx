import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  useColorScheme,
  Share,
  Alert,
} from 'react-native';
import HymnPickerModal from '@/components/modals/HymnPickerModal';
import CreditsModal from '@/components/modals/CreditsModal';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { hymnShareMessage } from '@/utils/share';
import {
  AArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flag,
  Info,
  Maximize,
  Share as ShareIcon,
} from 'lucide-react-native';
import KeepAwake from '@/components/common/KeepAwake';
import LikeButton from '@/components/common/LikeButton';
import AudioBar from '@/components/common/AudioBar';
import TextSizeStepper from '@/components/common/TextSizeStepper';
import ThemeControl from '@/components/common/ThemeControl';
import { getAudioAssetForHymnId } from '@/assets/audio';
import { useAudioPlayback } from '@/hooks/useAudioPlayback';
import { useGoHome } from '@/hooks/useGoHome';
import { useHymnInUse } from '@/hooks/useHymnInUse';
import { router, useLocalSearchParams } from 'expo-router';
import { usePostHog } from 'posthog-react-native';
import { trackScreen, trackFunnel, trackError } from '@/posthog/posthog';
import { allHymns as hymnsData } from '@/data/hymns';
import { useAppStore } from '@/store/appStore';
import { incrementSessionHymnsViewed } from '@/app/index';
import { categoryLabel } from '@/utils/categories';
import { getColors } from '@/utils/colors';
import { contentLanguageOf, hymnTitle, sungOrder, verseText } from '@/utils/hymnText';
import * as Haptics from 'expo-haptics';

const RECENT_AFTER_MS = 3000;

export default function HymnDetailScreen() {
  const insets = useSafeAreaInsets();
  const systemColorScheme = useColorScheme();
  const { id } = useLocalSearchParams();
  const posthog = usePostHog();
  const currentId = Array.isArray(id) ? id[0] : (id ?? '').toString();
  const isInUse = useHymnInUse(currentId);
  const goHome = useGoHome();
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isCreditsOpen, setIsCreditsOpen] = useState(false);
  const [isTextSizeOpen, setIsTextSizeOpen] = useState(false);

  const { language, theme, favorites, toggleFavorite, fontSize, incrementHymnsViewed, addRecentHymn } = useAppStore();
  
  // Use app theme if set, otherwise fall back to system theme
  const effectiveTheme = theme || systemColorScheme || 'light';
  
  const isDark = effectiveTheme === 'dark';
  const colors = getColors(isDark);
  const styles = createStyles(isDark, fontSize);
  const amharic = language === 'amharic';

  const hymn = hymnsData.find(h => h.id === currentId);
  const audioAsset = hymn ? getAudioAssetForHymnId(hymn.id) : undefined;

  // Memoize audio playback props to prevent unnecessary re-renders
  const audioPlaybackProps = useMemo(() => ({
    audioSource: audioAsset,
    hymnId: currentId,
    isInUse,
  }), [audioAsset, currentId, isInUse]);

  // Audio playback hook
  const {
    isPlaying,
    isLoading,
    position,
    duration,
    play,
    pause,
    seek,
    error,
  } = useAudioPlayback(audioPlaybackProps);


  // Compute neighbors by numeric id
  const sortedHymns = useMemo(() => {
    return [...hymnsData].sort((a, b) => Number(a.id) - Number(b.id));
  }, []);

  const currentIndex = useMemo(() => {
    return sortedHymns.findIndex((h) => h.id === currentId);
  }, [sortedHymns, currentId]);

  const prevId = currentIndex > 0 ? sortedHymns[currentIndex - 1]?.id ?? null : null;
  const nextId = currentIndex >= 0 && currentIndex < sortedHymns.length - 1
    ? sortedHymns[currentIndex + 1]?.id ?? null
    : null;

  const contentLanguage = hymn ? contentLanguageOf(hymn, language) : language;
  const parts = useMemo(() => (hymn ? sungOrder(hymn) : []), [hymn]);

  // Scroll to top on hymn change
  const scrollRef = useRef<ScrollView | null>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [currentId]);

  // Track hymn view and increment counters for review prompt
  useEffect(() => {
    if (hymn) {
      incrementHymnsViewed();
      incrementSessionHymnsViewed();
      trackScreen('HymnDetail', { hymn_id: hymn.id });
      posthog.capture('hymn_viewed', {
        hymn_id: hymn.id,
        hymn_title_english: hymn.title.english,
        hymn_title_amharic: hymn.title.amharic,
        author_english: hymn.author?.english,
        author_amharic: hymn.author?.amharic,
        category: hymn.tags?.[0] || 'uncategorized',
        tags: hymn.tags,
        has_audio: !!audioAsset,
        display_language: contentLanguage,
        is_favorited: favorites.includes(hymn.id),
      });
      trackFunnel('HYMN_VIEWED', { hymn_id: hymn.id, has_audio: !!audioAsset });
    }
  }, [currentId]);

  // A hymn counts as recent once it has been open for a moment, so stepping
  // through with the arrows doesn't push out the ones that were really used
  useEffect(() => {
    if (!hymn) return;
    const timer = setTimeout(() => addRecentHymn(hymn.id), RECENT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [hymn, addRecentHymn]);

  if (!hymn) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.errorText}>{amharic ? 'መዝሙሩ አልተገኘም' : 'Hymn not found'}</Text>
        <TouchableOpacity
          style={[styles.linkRow, { alignSelf: 'center' }]}
          onPress={() => goHome()}
          accessibilityRole="button"
        >
          <Text style={styles.linkText}>{amharic ? 'ወደ መዝሙሮቹ ይመለሱ' : 'Back to the hymns'}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const isFavorited = favorites.includes(hymn.id);

  const goTo = async (neighborId: string | null) => {
    if (!neighborId) return;
    await Haptics.selectionAsync();
    router.replace(`/hymn/${neighborId}`);
  };

  const handleShare = async () => {
    try {
      const result = await Share.share({
        message: hymnShareMessage(hymn, contentLanguage),
        title: 'Mesgana',
      });

      posthog.capture('share_initiated', {
        share_type: 'hymn',
        source: 'hymn_detail_screen',
        hymn_id: hymn.id,
        hymn_title_english: hymn.title.english,
        share_action: result.action,
        was_shared: result.action === Share.sharedAction,
        was_dismissed: result.action === Share.dismissedAction,
      });
    } catch (error) {
      Alert.alert(amharic ? 'ማጋራት አልተቻለም። እንደገና ይሞክሩ።' : 'Could not share. Please try again.');
      trackError('share_failed', error as Error, { source: 'hymn_detail_screen', hymn_id: hymn.id });
    }
  };


  const title = hymnTitle(hymn, contentLanguage);
  // The lyrics and the printed hymnal are Amharic, so English menus show that title too
  const amharicTitle = contentLanguage === 'english' && hymn.title.amharic !== title ? hymn.title.amharic : '';

  const openSubject = async (subject: string) => {
    await Haptics.selectionAsync();
    // "at" makes a second tap on the same subject count as a new request
    goHome({ subject, at: Date.now().toString() });
  };

  return (
    <View style={styles.container}>
      {/* Lyrics must stay on screen for the whole song */}
      {isInUse && <KeepAwake />}
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => goHome()}
          accessibilityRole="button"
          accessibilityLabel={amharic ? 'ወደ መዝሙሮቹ ይመለሱ' : 'Back to the hymns'}
        >
          <ChevronLeft size={26} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerNumber} maxFontSizeMultiplier={1.3}>{hymn.id}</Text>
        {parts.length > 0 && (
          <TouchableOpacity
            style={styles.iconButton}
            onPress={async () => {
              await Haptics.selectionAsync();
              router.push(`/sing/${hymn.id}`);
            }}
            accessibilityRole="button"
            accessibilityLabel={amharic ? 'በሙሉ ስክሪን ይዘምሩ' : 'Sing in full screen'}
          >
            <Maximize size={24} color={colors.text} />
          </TouchableOpacity>
        )}
        <TouchableOpacity
          style={[styles.iconButton, isTextSizeOpen && styles.iconButtonActive]}
          onPress={async () => {
            await Haptics.selectionAsync();
            setIsTextSizeOpen((open) => !open);
          }}
          accessibilityRole="button"
          accessibilityLabel={amharic ? 'የጽሑፍ መጠን እና ገጽታ' : 'Text size and theme'}
          accessibilityState={{ expanded: isTextSizeOpen }}
        >
          <AArrowUp size={26} color={colors.text} />
        </TouchableOpacity>
        <LikeButton
          hymn={hymn}
          isActive={isFavorited}
          isDark={isDark}
          onToggle={() => {
            toggleFavorite(hymn.id);
            posthog.capture('hymn_favorited', {
              hymn_id: hymn.id,
              hymn_title_english: hymn.title.english,
              hymn_title_amharic: hymn.title.amharic,
              author_english: hymn.author?.english,
              category: hymn.tags?.[0] || 'uncategorized',
              action: isFavorited ? 'unfavorited' : 'favorited',
              is_now_favorited: !isFavorited,
              source: 'hymn_detail_screen',
              total_favorites_after: isFavorited ? favorites.length - 1 : favorites.length + 1,
            });
            if (!isFavorited) {
              trackFunnel('HYMN_FAVORITED', { hymn_id: hymn.id });
            }
          }}
        />
        <TouchableOpacity
          style={styles.iconButton}
          onPress={handleShare}
          accessibilityRole="button"
          accessibilityLabel={amharic ? 'መዝሙሩን ያጋሩ' : 'Share hymn'}
        >
          <ShareIcon size={24} color={colors.text} />
        </TouchableOpacity>
      </View>

      {isTextSizeOpen && (
        <View style={styles.textSizePanel}>
          <TextSizeStepper isDark={isDark} />
          <ThemeControl isDark={isDark} />
        </View>
      )}

      <ScrollView
        ref={scrollRef}
        style={styles.content}
        contentContainerStyle={styles.contentEnd}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titles}>
          <Text style={styles.hymnTitle} accessibilityRole="header">{title}</Text>
          {amharicTitle !== '' && <Text style={styles.amharicTitle}>{amharicTitle}</Text>}
        </View>
        {parts.length === 0 && (
          <Text style={styles.noLyrics}>
            {amharic ? 'የዚህ መዝሙር ግጥም ገና በመተግበሪያው ውስጥ የለም።' : 'The lyrics of this hymn are not in the app yet.'}
          </Text>
        )}
        {parts.map(({ verse, number }, index) => (
          <View key={index} style={[styles.verseContainer, verse.type === 'chorus' && styles.chorus]}>
            {verse.type === 'chorus' && <View style={styles.chorusBar} />}
            <Text style={styles.verseLabel}>{number ?? (amharic ? 'አዝማች' : 'Chorus')}</Text>
            <Text style={styles.verseText}>{verseText(verse, contentLanguage)}</Text>
          </View>
        ))}

        <View style={styles.tagsContainer}>
          {hymn.tags.map((tag) => (
            <TouchableOpacity
              key={tag}
              style={styles.tag}
              onPress={() => openSubject(tag)}
              accessibilityRole="button"
              accessibilityLabel={
                amharic ? `ርዕሰ ጉዳይ፦ ${categoryLabel(tag, language)}` : `Show all hymns about ${categoryLabel(tag, language)}`
              }
            >
              <Text style={styles.tagText}>{categoryLabel(tag, language)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.linkRow}
          onPress={async () => {
            await Haptics.selectionAsync();
            setIsCreditsOpen(true);
          }}
          accessibilityRole="button"
        >
          <Info size={20} color={colors.accentText} />
          <Text style={styles.linkText}>{amharic ? 'ስለ መዝሙሩ' : 'About this hymn'}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.linkRow}
          onPress={() => router.push(`/feedback?type=lyrics&hymn=${hymn.id}`)}
          accessibilityRole="button"
        >
          <Flag size={20} color={colors.accentText} />
          <Text style={styles.linkText}>
            {parts.length === 0
              ? (amharic ? 'የጎደለውን ግጥም ያሳውቁ' : 'Report missing lyrics')
              : (amharic ? 'በዚህ መዝሙር ላይ ስህተት ያሳውቁ' : 'Report a mistake in this hymn')}
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <View style={[styles.bottomControls, { paddingBottom: insets.bottom + 8 }]}>
        {audioAsset && (
          <AudioBar
            isDark={isDark}
            isPlaying={isPlaying}
            isLoading={isLoading}
            hasError={error !== null}
            onTogglePlay={isPlaying ? pause : play}
            position={position}
            duration={duration}
            onSeek={seek}
          />
        )}
        <View style={styles.controlsRow}>
          <TouchableOpacity
            disabled={!prevId}
            accessibilityRole="button"
            accessibilityLabel={amharic ? `ያለፈው መዝሙር ${prevId ?? ''}` : `Previous hymn ${prevId ?? ''}`}
            style={[styles.neighbor, !prevId && styles.neighborHidden]}
            onPress={() => goTo(prevId)}
          >
            <ChevronLeft size={22} color={colors.text} />
            <Text style={styles.neighborText} maxFontSizeMultiplier={1.4}>{prevId}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.chooser}
            onPress={async () => {
              await Haptics.selectionAsync();
              setIsPickerOpen(true);
            }}
            accessibilityRole="button"
            accessibilityLabel={
              amharic ? `መዝሙር ይምረጡ፣ አሁን ያለው መዝሙር ${hymn.id}` : `Choose hymn, current hymn ${hymn.id}`
            }
          >
            <Text style={styles.chooserText} maxFontSizeMultiplier={1.4}>
              {amharic ? 'መዝሙር' : 'Hymn'} {hymn.id}
            </Text>
            <ChevronDown size={20} color={colors.text} />
          </TouchableOpacity>

          <TouchableOpacity
            disabled={!nextId}
            accessibilityRole="button"
            accessibilityLabel={amharic ? `ቀጣይ መዝሙር ${nextId ?? ''}` : `Next hymn ${nextId ?? ''}`}
            style={[styles.neighbor, styles.neighborNext, !nextId && styles.neighborHidden]}
            onPress={() => goTo(nextId)}
          >
            <Text style={styles.neighborText} maxFontSizeMultiplier={1.4}>{nextId}</Text>
            <ChevronRight size={22} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <HymnPickerModal
        visible={isPickerOpen}
        onClose={() => setIsPickerOpen(false)}
        hymns={sortedHymns}
        currentId={currentId}
        language={language}
        isDark={isDark}
        onSelect={(hid) => router.replace(`/hymn/${hid}`)}
      />

      <CreditsModal
        visible={isCreditsOpen}
        onClose={() => setIsCreditsOpen(false)}
        hymn={hymn}
        isDark={isDark}
        language={language}
      />
    </View>
  );
}

const createStyles = (isDark: boolean, fontSize: number) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    centered: { alignItems: 'center', justifyContent: 'center', gap: 8 },
    header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingBottom: 4 },
    iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
    iconButtonActive: { backgroundColor: colors.subtle },
    headerNumber: { flex: 1, fontSize: 26, fontWeight: '700', color: colors.text },
    textSizePanel: {
      paddingHorizontal: 20,
      paddingVertical: 12,
      gap: 12,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    content: { flex: 1, paddingHorizontal: 20 },
    contentEnd: { paddingBottom: 24 },
    titles: { marginTop: 4, marginBottom: 20, gap: 2 },
    amharicTitle: { fontSize: 18, lineHeight: 28, color: colors.secondary },
    hymnTitle: { fontSize: 24, lineHeight: 34, fontWeight: '700', color: colors.text },
    noLyrics: { fontSize: 18, lineHeight: 28, color: colors.secondary },
    verseContainer: { marginBottom: 24 },
    chorus: {
      backgroundColor: colors.chorusFill,
      borderRadius: 10,
      overflow: 'hidden',
      paddingVertical: 12,
      paddingLeft: 18,
      paddingRight: 12,
    },
    chorusBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, backgroundColor: colors.accent },
    verseLabel: { fontSize: 16, fontWeight: '700', color: colors.accentText, marginBottom: 4 },
    verseText: { fontSize, lineHeight: fontSize * 1.6, color: colors.text },
    tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, marginBottom: 12 },
    tag: {
      minHeight: 48,
      justifyContent: 'center',
      paddingHorizontal: 16,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    tagText: { fontSize: 15, fontWeight: '600', color: colors.secondary },
    linkRow: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 10, minHeight: 48 },
    linkText: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: colors.accentText },
    bottomControls: {
      backgroundColor: colors.background,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingHorizontal: 16,
      paddingTop: 8,
    },
    controlsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    neighbor: { minWidth: 68, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 2 },
    neighborNext: { justifyContent: 'flex-end' },
    neighborHidden: { opacity: 0 },
    neighborText: { fontSize: 17, fontWeight: '600', color: colors.text },
    chooser: {
      flex: 1,
      minHeight: 48,
      paddingHorizontal: 8,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderRadius: 24,
      borderWidth: 1,
      borderColor: colors.strongBorder,
    },
    chooserText: { flexShrink: 1, textAlign: 'center', fontSize: 17, fontWeight: '700', color: colors.text },
    errorText: { fontSize: 18, color: colors.text, textAlign: 'center' },
  });
};
