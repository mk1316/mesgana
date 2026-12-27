import React from 'react';
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { getColors } from '@/utils/colors';

export function SettingsGroup({ title, isDark, children }: { title: string; isDark: boolean; children: React.ReactNode }) {
  const styles = createStyles(isDark);
  const rows = React.Children.toArray(children);
  return (
    <View style={styles.group}>
      <Text style={styles.title} accessibilityRole="header">{title}</Text>
      <View style={styles.card}>
        {rows.map((row, index) => (
          <View key={index} style={index > 0 && styles.divider}>{row}</View>
        ))}
      </View>
    </View>
  );
}

interface SettingsRowProps {
  label: string;
  isDark: boolean;
  icon?: LucideIcon;
  value?: string;
  onPress?: () => void;
}

export function SettingsRow({ label, isDark, icon: Icon, value, onPress }: SettingsRowProps) {
  const styles = createStyles(isDark);
  const colors = getColors(isDark);
  const content = (
    <>
      {Icon && <Icon size={20} color={colors.accent} />}
      <Text style={styles.label}>{label}</Text>
      {value && <Text style={styles.value}>{value}</Text>}
      {onPress && <ChevronRight size={18} color={colors.strongBorder} />}
    </>
  );
  if (!onPress) return <View style={styles.row}>{content}</View>;
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
      {content}
    </TouchableOpacity>
  );
}

interface SegmentedControlProps<T> {
  label: string;
  options: { value: T; label: string }[];
  selected: T;
  isDark: boolean;
  onSelect: (value: T) => void;
}

export function SegmentedControl<T extends string | null>(props: SegmentedControlProps<T>) {
  const { label, options, selected, isDark, onSelect } = props;
  const styles = createStyles(isDark);
  // With large text on a narrow screen the options go under each other, so no word is cut
  const { width, fontScale } = useWindowDimensions();
  const isStacked = width / (options.length * fontScale) < 95;
  return (
    <View style={[styles.segments, isStacked && styles.segmentsStacked]} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((option) => {
        const isSelected = option.value === selected;
        return (
          <TouchableOpacity
            key={option.label}
            style={[styles.segment, !isStacked && styles.segmentInRow, isSelected && styles.segmentSelected]}
            onPress={() => onSelect(option.value)}
            accessibilityRole="radio"
            accessibilityLabel={option.label}
            accessibilityState={{ checked: isSelected }}
          >
            <Text style={[styles.segmentText, isSelected && styles.segmentTextSelected]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const createStyles = (isDark: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    group: { marginBottom: 24 },
    title: {
      fontSize: 14,
      fontWeight: '600',
      color: colors.secondary,
      marginBottom: 8,
      marginLeft: 4,
    },
    card: {
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.card,
      overflow: 'hidden',
    },
    divider: { borderTopWidth: 1, borderTopColor: colors.subtle },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingHorizontal: 16, paddingVertical: 10 },
    label: { flex: 1, fontSize: 16, color: colors.text },
    value: { fontSize: 15, color: colors.secondary },
    segments: {
      flexDirection: 'row',
      borderRadius: 10,
      padding: 3,
      backgroundColor: isDark ? colors.background : colors.subtle,
    },
    segmentsStacked: { flexDirection: 'column' },
    segment: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4 },
    segmentInRow: { flex: 1 },
    segmentSelected: { backgroundColor: colors.accentFill },
    segmentText: { fontSize: 15, fontWeight: '600', textAlign: 'center', color: colors.softText },
    segmentTextSelected: { color: colors.onAccent },
  });
};
