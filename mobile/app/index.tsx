import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import {
  AppState,
  View,
  Text,
  StyleSheet,
  Keyboard,
  type TextInput,
  ScrollView,
  TouchableOpacity,
  useColorScheme,
  useWindowDimensions,
  Pressable,
  FlatList,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, Music, Search, Settings as SettingsIcon, X } from 'lucide-react-native';
import { usePostHog } from 'posthog-react-native';
import { trackScreen, registerUserProperties, trackFunnel } from '@/posthog/posthog';
import AppButton from '@/components/common/AppButton';
import AppTextInput from '@/components/common/AppTextInput';
import LanguageWelcome from '@/components/common/LanguageWelcome';
import LikeButton from '@/components/common/LikeButton';
import SubjectsModal from '@/components/modals/SubjectsModal';
import { getAudioAssetForHymnId } from '@/assets/audio';
import { requestStoreReview, shouldShowReviewPrompt } from '@/utils/storeReview';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { allHymns as hymnsData, categories, type Hymn } from '@/data/hymns';
import { categoryLabel } from '@/utils/categories';
import { getColors } from '@/utils/colors';
import { firstAmharicLine, hymnTitle } from '@/utils/hymnText';
import { findLyricMatch, queriedNumber, searchWithinFilter } from '@/utils/hymnSearch';
import { createSearchSession } from '@/utils/searchSession';
import { useAppStore } from '@/store/appStore';
import * as Haptics from 'expo-haptics';

const WITH_AUDIO = 'With audio';
const FILTERS = [null, 'Favorites', WITH_AUDIO];
const SUBJECTS = categories.filter((c) => c !== 'Favorites');

// Session-level counter for hymns viewed (resets on app restart)
let sessionHymnsViewed = 0;

export function incrementSessionHymnsViewed() {
  sessionHymnsViewed++;
}

export function getSessionHymnsViewed() {
  return sessionHymnsViewed;
}

export default function HymnsScreen() {
  const systemColorScheme = useColorScheme();
  const posthog = usePostHog();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const hasCheckedReviewThisSession = useRef(false);

  const [isSubjectsOpen, setIsSubjectsOpen] = useState(false);
  const searchRef = useRef<TextInput>(null);
  const filtersRef = useRef<ScrollView>(null);
  const subjectRequest = useLocalSearchParams<{ subject?: string; at?: string }>();
  const { language, languageChosen, theme, favorites, recentHymns, toggleFavorite, review, recordReviewPrompt } = useAppStore();
  const insets = useSafeAreaInsets();
  const listRef = useRef<FlatList<Hymn>>(null);

  // Use app theme if set, otherwise fall back to system theme
  const effectiveTheme = theme || systemColorScheme || 'light';
  const isDark = effectiveTheme === 'dark';
  const { width } = useWindowDimensions();
  // Narrower filters on a phone, so that all four fit on most of them
  const filterPadding = width < 430 ? 11 : 16;
  const styles = useMemo(() => createStyles(isDark, filterPadding), [isDark, filterPadding]);
  const colors = getColors(isDark);
  const amharic = language === 'amharic';
  const subject = selectedCategory && SUBJECTS.includes(selectedCategory) ? selectedCategory : null;

  // A subject tag on a hymn page leads here
  useEffect(() => {
    if (!subjectRequest.subject || !SUBJECTS.includes(subjectRequest.subject)) return;
    setSearchQuery('');
    setSelectedCategory(subjectRequest.subject);
  }, [subjectRequest.subject, subjectRequest.at]);

  // Android's back button hides the keyboard but leaves the field focused
  useEffect(() => {
    const hidden = Keyboard.addListener('keyboardDidHide', () => searchRef.current?.blur());
    return () => hidden.remove();
  }, []);

  // Track screen view and register user properties
  useEffect(() => {
    trackScreen('HymnsList');
    registerUserProperties({
      app_language: language,
      app_theme: effectiveTheme,
      total_favorites: favorites.length,
    });
  }, [language, effectiveTheme, favorites.length]);

  // Check if we should show review prompt when returning to home screen
  useFocusEffect(
    useCallback(() => {
      // Only check once per session to avoid annoying users
      if (hasCheckedReviewThisSession.current) {
        return;
      }

      // Check if user has viewed 3+ hymns this session
      const sessionViews = getSessionHymnsViewed();
      if (sessionViews < 3) {
        return;
      }

      // Check if all other criteria are met
      if (shouldShowReviewPrompt(review)) {
        hasCheckedReviewThisSession.current = true;
        // Small delay so the screen transition completes first
        setTimeout(() => {
          handleReviewRequested();
        }, 500);
      }
    }, [review])
  );

  const handleReviewRequested = () => {
    recordReviewPrompt();
    // Straight to the store's own dialog: store rules don't allow asking
    // whether someone likes the app first
    requestStoreReview();
    posthog.capture('review_prompt_shown', {
      app_opens: review.appOpenCount,
      hymns_viewed: review.hymnsViewedCount,
      session_hymns_viewed: getSessionHymnsViewed(),
      prompt_number: review.reviewPromptCount + 1,
    });
  };

  const { hymns: filteredHymns, outsideFilter } = useMemo(() => {
    return searchWithinFilter(hymnsData, searchQuery, (hymn) => {
      if (!selectedCategory) return true;
      if (selectedCategory === 'Favorites') return favorites.includes(hymn.id);
      if (selectedCategory === WITH_AUDIO) return Boolean(getAudioAssetForHymnId(hymn.id));
      return hymn.tags.includes(selectedCategory);
    });
  }, [searchQuery, selectedCategory, favorites]);

  const recent = useMemo(
    () => recentHymns.flatMap((id) => hymnsData.find((hymn) => hymn.id === id) ?? []),
    [recentHymns]
  );

  // New results start at the best match, not wherever the old list was scrolled to
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [searchQuery, selectedCategory]);

  // One report per search: what was typed, and whether a hymn was opened
  const searchSession = useRef<ReturnType<typeof createSearchSession> | null>(null);
  searchSession.current ??= createSearchSession((search) => {
    posthog.capture('search_finished', {
      search_id: search.searchId,
      query: search.query,
      query_length: search.query.length,
      results_count: search.results,
      has_results: search.results > 0,
      failed_query: search.failedQuery,
      outcome: search.outcome,
      hymn_id: search.hymnId ?? null,
      result_position: search.position ?? null,
      open_number: search.openNumber,
      category_filter: search.filter,
      showed_outside_filter: search.outsideFilter,
      display_language: useAppStore.getState().language,
    });
    if (search.openNumber <= 1) trackFunnel('HYMN_SEARCHED', { results_count: search.results });
  });

  const searchState = {
    query: searchQuery.trim(),
    results: filteredHymns.length,
    filter: selectedCategory,
    outsideFilter,
  };

  useEffect(() => {
    if (!searchState.query) {
      searchSession.current?.cleared();
      return;
    }
    const timer = setTimeout(() => searchSession.current?.settled(searchState), 500);
    return () => clearTimeout(timer);
  }, [searchState.query, searchState.results, selectedCategory, outsideFilter]);

  useEffect(() => {
    const leaving = AppState.addEventListener('change', (state) => {
      if (state === 'background') searchSession.current?.leftApp();
    });
    return () => {
      leaving.remove();
      searchSession.current?.cleared();
    };
  }, []);

  const selectCategory = async (category: string | null) => {
    await Haptics.selectionAsync();
    // Tapping the active category turns it off
    const next = category === selectedCategory ? null : category;
    setSelectedCategory(next);
    posthog.capture('category_selected', {
      category: next,
      previous_category: selectedCategory,
      action: next === null ? 'deselected' : 'selected',
    });
  };

  const openHymn = async (id: string) => {
    if (searchState.query) {
      const index = filteredHymns.findIndex((hymn) => hymn.id === id);
      searchSession.current?.opened(searchState, id, index < 0 ? undefined : index + 1);
    }
    Keyboard.dismiss();
    await Haptics.selectionAsync();
    router.push(`/hymn/${id}`);
  };

  // Enter on a typed number goes straight to that hymn
  const submitSearch = () => {
    const number = queriedNumber(searchQuery);
    if (number && hymnsData.some((hymn) => hymn.id === number)) openHymn(number);
  };

  const filterLabel = (category: string | null) => {
    if (category === null) return amharic ? 'ሁሉም' : 'All';
    if (category === WITH_AUDIO) return amharic ? 'ቅጂ ያላቸው' : 'With recording';
    return categoryLabel(category, language);
  };

  const renderHymnCard = ({ item: hymn }: { item: Hymn }) => {
    const title = hymnTitle(hymn, language);
    const subtitle = firstAmharicLine(hymn) || hymn.author.english.split('\n').filter(Boolean).join(' · ');
    const isFavorited = favorites.includes(hymn.id);
    const hasAudio = Boolean(getAudioAssetForHymnId(hymn.id));
    const lyric = searchQuery.trim() ? findLyricMatch(hymn, searchQuery) : null;
    const audioLabel = amharic ? 'ቅጂ አለው' : 'has a recording';

    return (
      <View style={styles.hymnCard}>
        <TouchableOpacity
          style={styles.hymnOpen}
          onPress={() => openHymn(hymn.id)}
          accessibilityRole="button"
          accessibilityLabel={[
            hymn.id,
            title,
            lyric ? lyric.before + lyric.match + lyric.after : subtitle,
            hasAudio && audioLabel,
          ].filter(Boolean).join(', ')}
        >
          <Text style={styles.hymnNumber} maxFontSizeMultiplier={1.3}>{hymn.id}</Text>
          <View style={styles.hymnInfo}>
            <Text style={styles.hymnTitle}>{title}</Text>
            {lyric ? (
              <Text style={styles.lyric} numberOfLines={2}>
                {lyric.before}<Text style={styles.lyricMatch}>{lyric.match}</Text>{lyric.after}
              </Text>
            ) : (
              subtitle !== '' && <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
            )}
          </View>
          {hasAudio && <Music size={16} color={colors.secondary} />}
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
              source: 'hymn_list_screen',
              total_favorites_after: isFavorited ? favorites.length - 1 : favorites.length + 1,
            });
            if (!isFavorited) {
              trackFunnel('HYMN_FAVORITED', { hymn_id: hymn.id });
            }
          }}
        />
      </View>
    );
  };

  const renderEmpty = () => {
    const noFavorites = selectedCategory === 'Favorites' && favorites.length === 0;
    const text = noFavorites
      ? {
          title: amharic ? 'ገና ምንም ተወዳጅ የለም' : 'No favorites yet',
          body: amharic
            ? 'መዝሙርን እዚህ ለማስቀመጥ ከጎኑ ያለውን ልብ ይንኩ።'
            : 'Tap the heart on a hymn to keep it here.',
        }
      : {
          title: amharic ? 'ምንም መዝሙር አልተገኘም' : 'No hymns found',
          body: amharic
            ? 'ሌላ ቃል ወይም ቁጥር ይሞክሩ።'
            : 'Try another word or number.',
        };
    return (
      <View style={styles.emptyState}>
        <Text style={styles.emptyTitle}>{text.title}</Text>
        <Text style={styles.emptySubtitle}>{text.body}</Text>
        {selectedCategory !== null && (
          <AppButton
            label={amharic ? 'ሁሉንም መዝሙሮች ይመልከቱ' : searchQuery ? 'Search all hymns' : 'Show all hymns'}
            onPress={() => setSelectedCategory(null)}
          />
        )}
        {searchQuery !== '' && (
          <AppButton label={amharic ? 'ፍለጋውን ያጥፉ' : 'Clear search'} onPress={() => setSearchQuery('')} />
        )}
      </View>
    );
  };

  // Recent hymns are for getting back to one quickly, so they step aside for a search or filter
  const showRecent = recent.length > 0 && !searchQuery.trim() && selectedCategory === null;
  const listHeader = (
    <View>
      {showRecent && (
        <View style={styles.recent}>
          <Text style={styles.recentHeading} accessibilityRole="header">
            {amharic ? 'በቅርብ የተከፈቱ' : 'Recent'}
          </Text>
          <ScrollView
            // A newly opened hymn goes first, so start again from the beginning
            key={recent[0].id}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.recentScroll}
            contentContainerStyle={styles.recentContent}
            keyboardShouldPersistTaps="handled"
          >
            {recent.map((hymn) => (
              <TouchableOpacity
                key={hymn.id}
                style={styles.recentHymn}
                onPress={() => openHymn(hymn.id)}
                accessibilityRole="button"
                accessibilityLabel={`${hymn.id}, ${hymnTitle(hymn, language)}`}
              >
                <Text style={styles.recentNumber} maxFontSizeMultiplier={1.3}>{hymn.id}</Text>
                <Text style={styles.recentTitle} numberOfLines={1}>{hymnTitle(hymn, language)}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}
      <Text style={styles.resultsText} accessibilityLiveRegion="polite">
        {filteredHymns.length}{' '}
        {amharic
          ? (filteredHymns.length === 1 ? 'መዝሙር' : 'መዝሙሮች')
          : (filteredHymns.length === 1 ? 'hymn' : 'hymns')}
        {outsideFilter && (amharic
          ? ` · በ“${filterLabel(selectedCategory)}” ውስጥ የለም፣ ከሁሉም መዝሙሮች`
          : ` · not in ${filterLabel(selectedCategory)}, from all hymns`)}
      </Text>
    </View>
  );

  if (!languageChosen) return <LanguageWelcome isDark={isDark} />;

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.searchContainer}>
          <Search size={20} color={colors.secondary} />
          <AppTextInput
            ref={searchRef}
            isDark={isDark}
            style={styles.searchInput}
            placeholder={amharic ? 'ቁጥር፣ ርዕስ ወይም ግጥም' : 'Number, title or lyrics'}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onSubmitEditing={submitSearch}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={amharic ? 'በቁጥር፣ በርዕስ ወይም በግጥም ይፈልጉ' : 'Search by number, title or lyrics'}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              style={styles.clearButton}
              onPress={() => setSearchQuery('')}
              accessibilityRole="button"
              accessibilityLabel={amharic ? 'ፍለጋውን ያጥፉ' : 'Clear search'}
            >
              <X size={20} color={colors.secondary} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={styles.settingsButton}
          accessibilityRole="button"
          accessibilityLabel={amharic ? 'ቅንብሮች' : 'Settings'}
          onPress={async () => {
            await Haptics.selectionAsync();
            router.push('/settings');
          }}
        >
          <SettingsIcon size={24} color={colors.secondary} />
        </TouchableOpacity>
      </View>

      <View>
        <ScrollView
          ref={filtersRef}
          horizontal
          // The subject is the last filter: bring it and its clear button into view when one
          // is chosen. The native view gets its new width a moment after this event.
          onContentSizeChange={() => {
            setTimeout(() => {
              if (subject) filtersRef.current?.scrollToEnd({ animated: true });
              else filtersRef.current?.scrollTo({ x: 0, animated: true });
            }, 100);
          }}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoriesContent}
          keyboardShouldPersistTaps="handled"
        >
          {FILTERS.map((category) => {
            const isSelected = category === selectedCategory;
            return (
              <Pressable
                key={category ?? 'All'}
                style={[styles.categoryButton, isSelected && styles.selectedCategoryButton]}
                onPress={() => selectCategory(category)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
              >
                <Text style={[styles.categoryText, isSelected && styles.selectedCategoryText]}>
                  {filterLabel(category)}
                </Text>
              </Pressable>
            );
          })}
          <View style={[styles.subjectButton, subject !== null && styles.selectedCategoryButton]}>
            <Pressable
              style={[styles.subjectOpen, subject !== null && styles.subjectOpenSelected]}
              onPress={async () => {
                await Haptics.selectionAsync();
                Keyboard.dismiss();
                setIsSubjectsOpen(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={
                subject
                  ? `${amharic ? 'ርዕሰ ጉዳይ' : 'Subject'}: ${categoryLabel(subject, language)}`
                  : amharic ? 'ርዕሰ ጉዳዮች' : 'Subjects'
              }
              accessibilityState={{ selected: subject !== null }}
            >
              <Text style={[styles.categoryText, subject !== null && styles.selectedCategoryText]}>
                {subject ? categoryLabel(subject, language) : amharic ? 'ርዕሰ ጉዳዮች' : 'Subjects'}
              </Text>
              {!subject && <ChevronDown size={18} color={colors.secondary} />}
            </Pressable>
            {subject && (
              <Pressable
                style={styles.subjectClear}
                onPress={() => selectCategory(null)}
                accessibilityRole="button"
                accessibilityLabel={amharic ? 'ርዕሰ ጉዳዩን ያጥፉ' : 'Clear subject'}
              >
                <X size={20} color={colors.onAccent} />
              </Pressable>
            )}
          </View>
        </ScrollView>
      </View>

      <FlatList
        ref={listRef}
        style={styles.hymnsContainer}
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
        data={filteredHymns}
        keyExtractor={(hymn) => hymn.id}
        renderItem={renderHymnCard}
        initialNumToRender={10}
        windowSize={11}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={listHeader}
        ListEmptyComponent={renderEmpty}
      />

      <SubjectsModal
        visible={isSubjectsOpen}
        onClose={() => setIsSubjectsOpen(false)}
        subjects={SUBJECTS}
        selected={subject}
        onSelect={(chosen) => {
          if (chosen !== subject) selectCategory(chosen);
        }}
        language={language}
        isDark={isDark}
      />
    </View>
  );
}

const createStyles = (isDark: boolean, filterPadding: number) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 8, gap: 4 },
    searchContainer: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 50,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.strongBorder,
      borderRadius: 12,
      paddingLeft: 14,
    },
    searchInput: { flex: 1, fontSize: 16, color: colors.text, paddingHorizontal: 10, paddingVertical: 10 },
    clearButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    settingsButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
    categoriesContent: { paddingHorizontal: 16, paddingVertical: 10, gap: 6 },
    categoryButton: {
      minHeight: 48,
      justifyContent: 'center',
      paddingHorizontal: filterPadding,
      borderRadius: 24,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subjectButton: {
      flexDirection: 'row',
      minHeight: 48,
      borderRadius: 24,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    subjectOpen: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: filterPadding, paddingRight: 12 },
    subjectOpenSelected: { paddingRight: 0 },
    subjectClear: { width: 48, alignItems: 'center', justifyContent: 'center' },
    selectedCategoryButton: { backgroundColor: colors.accentFill, borderColor: colors.accentFill },
    categoryText: { fontSize: 15, fontWeight: '600', color: colors.secondary },
    selectedCategoryText: { color: colors.onAccent },
    resultsText: { fontSize: 14, color: colors.secondary, paddingHorizontal: 4, marginBottom: 6 },
    recent: { marginBottom: 14 },
    recentHeading: { fontSize: 14, color: colors.secondary, paddingHorizontal: 4, marginBottom: 6 },
    recentScroll: { marginHorizontal: -16 }, // cards slide under the screen edge
    recentContent: { paddingHorizontal: 16, gap: 8 },
    recentHymn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 48,
      maxWidth: 230,
      paddingHorizontal: 14,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
    },
    recentNumber: { fontSize: 18, fontWeight: '700', color: colors.accentText },
    recentTitle: { flexShrink: 1, fontSize: 16, color: colors.text },
    hymnsContainer: { flex: 1, paddingHorizontal: 16 },
    hymnCard: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 64,
      backgroundColor: colors.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 8,
      paddingRight: 4,
    },
    hymnOpen: { flex: 1, flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', paddingLeft: 12, paddingVertical: 10 },
    hymnNumber: { minWidth: 46, fontSize: 20, fontWeight: '700', color: colors.accentText },
    hymnInfo: { flex: 1, marginRight: 8 },
    hymnTitle: { fontSize: 18, lineHeight: 25, fontWeight: '600', color: colors.text },
    subtitle: { fontSize: 15, lineHeight: 22, color: colors.secondary },
    lyric: { fontSize: 16, lineHeight: 24, color: colors.secondary },
    lyricMatch: { fontWeight: '700', color: colors.text },
    emptyState: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 24, gap: 12 },
    emptyTitle: { fontSize: 18, fontWeight: '600', color: colors.text, textAlign: 'center' },
    emptySubtitle: { fontSize: 16, lineHeight: 23, color: colors.secondary, textAlign: 'center', marginBottom: 8 },
  });
};
