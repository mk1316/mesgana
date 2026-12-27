import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check } from 'lucide-react-native';
import type { Language } from '@/store/appStore';
import { categoryLabel } from '@/utils/categories';
import { getColors } from '@/utils/colors';

interface SubjectsModalProps {
  visible: boolean;
  onClose: () => void;
  subjects: string[];
  selected: string | null;
  onSelect: (subject: string) => void;
  language: Language;
  isDark: boolean;
}

export default function SubjectsModal(props: SubjectsModalProps) {
  const { visible, onClose, subjects, selected, onSelect, language, isDark } = props;
  const insets = useSafeAreaInsets();
  const styles = createStyles(isDark);
  const colors = getColors(isDark);
  const amharic = language === 'amharic';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={[styles.overlay, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.card}>
          <Text style={styles.title} accessibilityRole="header">{amharic ? 'ርዕሰ ጉዳይ ይምረጡ' : 'Choose a subject'}</Text>
          <ScrollView style={styles.list}>
            {subjects.map((subject) => {
              const isSelected = subject === selected;
              return (
                <TouchableOpacity
                  key={subject}
                  style={[styles.item, isSelected && styles.itemSelected]}
                  onPress={() => {
                    onClose();
                    onSelect(subject);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.itemText, isSelected && styles.itemTextSelected]}>
                    {categoryLabel(subject, language)}
                  </Text>
                  {isSelected && <Check size={20} color={colors.onAccent} />}
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <TouchableOpacity style={styles.close} onPress={onClose} accessibilityRole="button">
            <Text style={styles.closeText}>{amharic ? 'ይዝጉ' : 'Close'}</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (isDark: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 20,
    },
    card: {
      width: '100%',
      maxWidth: 440,
      flexShrink: 1,
      borderRadius: 16,
      backgroundColor: colors.card,
      padding: 16,
      paddingBottom: 8,
    },
    title: { fontSize: 18, fontWeight: '700', color: colors.text, marginBottom: 12, paddingHorizontal: 12 },
    list: { flexGrow: 0, flexShrink: 1 },
    item: {
      minHeight: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 8,
    },
    itemSelected: { backgroundColor: colors.accentFill },
    itemText: { flex: 1, fontSize: 17, color: colors.text },
    itemTextSelected: { fontWeight: '600', color: colors.onAccent },
    close: { minHeight: 48, marginTop: 6, alignItems: 'center', justifyContent: 'center' },
    closeText: { fontSize: 16, fontWeight: '600', color: colors.accentText },
  });
};
