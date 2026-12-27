import React from 'react';
import {
  Modal,
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import type { Hymn } from '@/data/hymns';
import { categoryLabel } from '@/utils/categories';
import { getColors } from '@/utils/colors';

type Language = 'amharic' | 'english';

export interface CreditsModalProps {
  visible: boolean;
  onClose: () => void;
  hymn: Hymn;
  isDark: boolean;
  language: Language; // for labels
}

export default function CreditsModal(props: CreditsModalProps) {
  const { visible, onClose, hymn, isDark, language } = props;
  const styles = createStyles(isDark);

  const label = (en: string, am: string) => (language === 'amharic' ? am : en);

  const author = [hymn.author.english, hymn.author.amharic].filter(Boolean).join('\n');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, styles.modalTitleCentered]}>
              {label('About this hymn', 'ስለ መዝሙሩ')}
            </Text>
          </View>

          <ScrollView style={styles.contentArea}>
            <View>
              <View style={styles.row}>
                <Text style={styles.label}>{label('Hymn', 'መዝሙር')}</Text>
                <Text style={styles.value}>{hymn.id}</Text>
              </View>

              <View style={styles.row}>
                <Text style={styles.label}>{label('Title (English)', 'ርዕስ (እንግሊዝኛ)')}</Text>
                <Text style={styles.value}>{hymn.title.english}</Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>{label('Title (Amharic)', 'ርዕስ (አማርኛ)')}</Text>
                <Text style={styles.value}>{hymn.title.amharic}</Text>
              </View>

              {author !== '' && (
                <View style={styles.row}>
                  <Text style={styles.label}>{label('Author', 'ደራሲ')}</Text>
                  <Text style={styles.value}>{author}</Text>
                </View>
              )}

              {hymn.tags?.length > 0 && (
                <View style={styles.tagsSection}>
                  <Text style={styles.label}>{label('Subjects', 'ርዕሰ ጉዳዮች')}</Text>
                  <View style={styles.tagsRow}>
                    {hymn.tags.map((t) => (
                      <View key={t} style={styles.tagChip}>
                        <Text style={styles.tagText}>{categoryLabel(t, language)}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </ScrollView>

          <TouchableOpacity
            style={styles.modalClose}
            accessibilityRole="button"
            onPress={async () => {
              await Haptics.selectionAsync();
              onClose();
            }}
          >
            <Text style={styles.modalCloseText}>{label('Close', 'ይዝጉ')}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (isDark: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    },
    modalCard: {
      width: '94%',
      maxHeight: '90%',
      maxWidth: 420,
      borderRadius: 16,
      backgroundColor: colors.card,
      padding: 16,
    },
    modalHeader: {
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: '700',
      color: colors.text,
    },
    modalTitleCentered: {
      textAlign: 'center',
      width: '100%',
    },
    contentArea: {
      alignSelf: 'stretch',
      flexGrow: 0,
      flexShrink: 1,
    },
    row: {
      flexDirection: 'column',
      alignItems: 'flex-start',
      justifyContent: 'flex-start',
      gap: 4,
      marginBottom: 12,
    },
    label: {
      color: colors.secondary,
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 2,
    },
    value: {
      color: colors.text,
      fontSize: 16,
      lineHeight: 24,
      fontWeight: '500',
      textAlign: 'left',
      width: '100%',
    },
    tagsSection: {
      marginTop: 6,
      marginBottom: 8,
    },
    tagsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      marginTop: 8,
    },
    tagChip: {
      borderRadius: 12,
      paddingHorizontal: 10,
      paddingVertical: 6,
      backgroundColor: colors.inset,
    },
    tagText: {
      color: colors.text,
      fontSize: 14,
      fontWeight: '500',
    },
    modalClose: {
      marginTop: 12,
      minHeight: 48,
      justifyContent: 'center',
      alignSelf: 'center',
      paddingVertical: 12,
      paddingHorizontal: 24,
      borderRadius: 10,
      backgroundColor: colors.border,
    },
    modalCloseText: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
    },
  });
};
