import React, { useRef } from 'react';
import { TouchableOpacity, Animated, StyleSheet } from 'react-native';
import { Heart } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import type { Hymn } from '@/data/hymns';
import { useAppStore } from '@/store/appStore';
import { getColors } from '@/utils/colors';
import { hymnTitle } from '@/utils/hymnText';

export interface LikeButtonProps {
  hymn: Hymn;
  isActive: boolean;
  onToggle: () => void | Promise<void>;
  isDark: boolean;
}

export default function LikeButton({ hymn, isActive, onToggle, isDark }: LikeButtonProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const language = useAppStore((state) => state.language);
  const colors = getColors(isDark);

  // A list has one of these per row, so each says which hymn it is for
  const title = hymnTitle(hymn, language);
  const label =
    language === 'amharic'
      ? `መዝሙር ${hymn.id}፣ ${title}፣ ${isActive ? 'ከተወዳጆች ያስወግዱ' : 'ወደ ተወዳጆች ይጨምሩ'}`
      : `${isActive ? 'Remove' : 'Add'} hymn ${hymn.id}, ${title}, ${isActive ? 'from' : 'to'} favorites`;

  const handlePress = async () => {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Animated.sequence([
      Animated.spring(scale, {
        toValue: 1.2,
        useNativeDriver: true,
        stiffness: 200,
        damping: 12,
        mass: 0.5,
      }),
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        stiffness: 220,
        damping: 15,
        mass: 0.7,
      }),
    ]).start();
    await onToggle();
  };

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: isActive }}
      onPress={handlePress}
      style={styles.button}
      activeOpacity={0.8}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <Heart
          size={24}
          color={isActive ? colors.accent : colors.secondary}
          fill={isActive ? colors.accent : 'transparent'}
        />
      </Animated.View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
