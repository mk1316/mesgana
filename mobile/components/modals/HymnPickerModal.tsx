import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { usePostHog } from 'posthog-react-native';
import type { Hymn } from '@/data/hymns';
import AppTextInput from '@/components/common/AppTextInput';
import type { Language } from '@/store/appStore';
import { getColors } from '@/utils/colors';
import { findLyricMatch, queriedNumber, searchHymns } from '@/utils/hymnSearch';
import { hymnTitle } from '@/utils/hymnText';

const TITLE_LINE = 22;
const ROW_PADDING = 8;
const ROW_GAP = 6;

const STRINGS = {
  english: {
    placeholder: 'Number, title or lyrics',
    search: 'Search by number, title or lyrics',
    none: 'No hymns found',
    close: 'Close',
  },
  amharic: {
    placeholder: 'ቁጥር፣ ርዕስ ወይም ግጥም',
    search: 'በቁጥር፣ በርዕስ ወይም በግጥም ይፈልጉ',
    none: 'ምንም መዝሙር አልተገኘም',
    close: 'ይዝጉ',
  },
};

export interface HymnPickerModalProps {
  visible: boolean;
  onClose: () => void;
  hymns: Hymn[]; // in number order
  currentId?: string;
  language: Language;
  isDark: boolean;
  onSelect: (id: string) => void;
}

export default function HymnPickerModal(props: HymnPickerModalProps) {
  const { visible, onClose, hymns, currentId, language, isDark, onSelect } = props;

  const posthog = usePostHog();
  const insets = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const isShortScreen = height < 700;
  // Room for a two-line title in every row. With all rows the same height, the full
  // list can open at the current hymn without measuring the ones above it.
  const rowHeight = Math.ceil(2 * TITLE_LINE * fontScale + 2 * ROW_PADDING);
  const styles = createStyles(isDark, rowHeight);
  const t = STRINGS[language];
  const listRef = useRef<FlatList<Hymn>>(null);
  const [query, setQuery] = useState('');
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  const results = useMemo(() => searchHymns(hymns, query), [hymns, query]);
  const currentIndex = Math.max(0, hymns.findIndex((h) => h.id === currentId));

  useEffect(() => {
    if (visible) setQuery('');
  }, [visible]);

  useEffect(() => {
    const shown = Keyboard.addListener('keyboardDidShow', () => setIsKeyboardOpen(true));
    const hidden = Keyboard.addListener('keyboardDidHide', () => setIsKeyboardOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);

  const isSearching = query.trim() !== '';
  // On a small screen, or with large text, the keyboard would leave no room for results
  const isCramped = isKeyboardOpen && (isShortScreen || fontScale > 1.3);

  const titleOf = (hymn: Hymn) => hymnTitle(hymn, language);

  // Enter opens a hymn only when there is no doubt which one is meant
  const submit = () => {
    const wanted = queriedNumber(query);
    const match = wanted ? hymns.find((h) => h.id === wanted) : undefined;
    if (match) select(match);
    else if (isSearching && results.length === 1) select(results[0]);
    else Keyboard.dismiss();
  };

  const select = async (hymn: Hymn) => {
    await Haptics.selectionAsync();
    onClose();
    if (hymn.id === currentId) return;
    posthog.capture('hymn_picker_selected', {
      selected_hymn_id: hymn.id,
      previous_hymn_id: currentId ?? null,
      hymn_title: titleOf(hymn),
      total_hymns_in_picker: hymns.length,
      used_search: isSearching,
    });
    onSelect(hymn.id);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.modalOverlay} behavior="padding">
        <View
          style={[
            styles.modalCard,
            {
              height: height * 0.8,
              marginTop: insets.top + 8,
              marginBottom: (isKeyboardOpen ? 0 : insets.bottom) + 8,
            },
          ]}
        >
          <AppTextInput
            isDark={isDark}
            style={styles.input}
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              listRef.current?.scrollToOffset({ offset: 0, animated: false });
            }}
            onSubmitEditing={submit}
            placeholder={t.placeholder}
            autoCorrect={false}
            returnKeyType="search"
            accessibilityLabel={t.search}
          />
          <FlatList
            // Results vary in height, so they get a list of their own that measures them
            key={isSearching ? 'results' : 'all'}
            ref={listRef}
            style={styles.modalList}
            data={results}
            keyExtractor={(hymn) => hymn.id}
            initialScrollIndex={isSearching ? undefined : currentIndex}
            getItemLayout={
              isSearching
                ? undefined
                : (_, index) => ({ length: rowHeight + ROW_GAP, offset: (rowHeight + ROW_GAP) * index, index })
            }
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={<Text style={styles.empty}>{t.none}</Text>}
            renderItem={({ item: hymn }) => {
              const isActive = hymn.id === currentId;
              const lyric = isSearching ? findLyricMatch(hymn, query) : null;
              return (
                <TouchableOpacity
                  style={[styles.modalItem, isSearching ? styles.resultHeight : styles.fixedHeight, isActive && styles.modalItemActive]}
                  onPress={() => select(hymn)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                >
                  <Text
                    style={[styles.modalItemNumber, isActive && styles.modalItemTextActive]}
                    maxFontSizeMultiplier={1.3}
                  >
                    {hymn.id}
                  </Text>
                  <View style={styles.modalItemInfo}>
                    <Text style={[styles.modalItemText, isActive && styles.modalItemTextActive]} numberOfLines={2}>
                      {titleOf(hymn)}
                    </Text>
                    {lyric && (
                      <Text style={[styles.lyric, isActive && styles.modalItemTextActive]} numberOfLines={2}>
                        {lyric.before}
                        <Text style={[styles.lyricMatch, isActive && styles.modalItemTextActive]}>{lyric.match}</Text>
                        {lyric.after}
                      </Text>
                    )}
                  </View>
                </TouchableOpacity>
              );
            }}
          />

          {!isCramped && (
            <TouchableOpacity style={styles.modalClose} onPress={onClose} accessibilityRole="button">
              <Text style={styles.modalCloseText}>{t.close}</Text>
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const createStyles = (isDark: boolean, rowHeight: number) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    modalCard: {
      width: '100%',
      maxWidth: 440,
      flexShrink: 1,
      borderRadius: 16,
      backgroundColor: colors.card,
      padding: 16,
      paddingBottom: 8,
    },
    input: {
      fontSize: 18,
      color: colors.text,
      borderWidth: 1,
      borderColor: colors.strongBorder,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      marginBottom: 12,
    },
    modalList: { flex: 1 },
    empty: { fontSize: 16, textAlign: 'center', color: colors.secondary, paddingVertical: 24 },
    modalItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 12,
      borderRadius: 8,
      marginBottom: ROW_GAP,
      backgroundColor: colors.inset,
    },
    fixedHeight: { height: rowHeight },
    resultHeight: { minHeight: 52, paddingVertical: ROW_PADDING },
    modalItemInfo: { flex: 1 },
    lyric: { fontSize: 15, lineHeight: 23, color: colors.secondary },
    lyricMatch: { fontWeight: '700', color: colors.text },
    modalItemActive: { backgroundColor: colors.accentFill },
    modalItemNumber: { minWidth: 34, fontSize: 17, fontWeight: '700', color: colors.text },
    modalItemText: { fontSize: 16, lineHeight: TITLE_LINE, color: colors.text },
    modalItemTextActive: { color: colors.onAccent },
    modalClose: {
      alignSelf: 'stretch',
      minHeight: 48,
      marginTop: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modalCloseText: { fontSize: 16, fontWeight: '600', color: colors.accentText },
  });
};
