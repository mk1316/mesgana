import React from 'react';
import {
  TouchableOpacity,
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  GestureResponderEvent,
  useColorScheme,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useAppStore } from '@/store/appStore';
import { getColors } from '@/utils/colors';

type ButtonVariant = 'primary' | 'secondary' | 'outline';
type ButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps {
  label: string;
  onPress: (event?: GestureResponderEvent) => void | Promise<void>;
  variant?: ButtonVariant;
  size?: ButtonSize;
  disabled?: boolean;
  loading?: boolean;
  fullWidth?: boolean;
  haptic?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

export default function AppButton(props: AppButtonProps) {
  const {
    label,
    onPress,
    variant = 'secondary',
    size = 'md',
    disabled = false,
    loading = false,
    fullWidth = false,
    haptic = true,
    leftIcon,
    rightIcon,
    style,
    textStyle,
    accessibilityLabel,
  } = props;

  const systemColorScheme = useColorScheme();
  const { theme } = useAppStore();
  const isDark = (theme || systemColorScheme || 'light') === 'dark';

  const styles = React.useMemo(() => createStyles(isDark), [isDark]);
  const colors = getColors(isDark);

  const containerStyles = [
    styles.base,
    fullWidth && styles.fullWidth,
    size === 'sm' && styles.sizeSm,
    size === 'md' && styles.sizeMd,
    size === 'lg' && styles.sizeLg,
    variant === 'primary' && styles.primary,
    variant === 'secondary' && styles.secondary,
    variant === 'outline' && styles.outline,
    disabled && !loading && styles.disabled,
    style,
  ];

  const labelStyles = [
    styles.label,
    variant === 'primary' && styles.labelOnPrimary,
    variant === 'secondary' && styles.labelOnSecondary,
    variant === 'outline' && styles.labelOnOutline,
    disabled && !loading && styles.labelDisabled,
    size === 'sm' && styles.labelSm,
    size === 'lg' && styles.labelLg,
    textStyle,
  ];

  const handlePress = async (e: GestureResponderEvent) => {
    if (disabled || loading) return;
    if (haptic) await Haptics.selectionAsync();
    await onPress?.(e);
  };

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || label}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={containerStyles}
    >
      <View style={styles.contentRow}>
        {leftIcon && <View style={styles.icon}>{leftIcon}</View>}
        <Text style={labelStyles}>
          {label}
        </Text>
        {loading ? (
          <ActivityIndicator size="small" color={variant === 'primary' ? colors.onAccent : colors.text} />
        ) : (
          rightIcon && <View style={styles.icon}>{rightIcon}</View>
        )}
      </View>
    </TouchableOpacity>
  );
}

const createStyles = (isDark: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    base: {
      borderRadius: 12,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    fullWidth: {
      alignSelf: 'stretch',
    },
    sizeSm: {
      minHeight: 36,
      paddingVertical: 8,
    },
    sizeMd: {
      minHeight: 48,
      paddingVertical: 10,
    },
    sizeLg: {
      minHeight: 52,
      paddingVertical: 12,
    },
    primary: {
      backgroundColor: colors.accentFill,
      borderColor: colors.accentFill,
    },
    secondary: {
      backgroundColor: colors.card,
      borderColor: colors.strongBorder,
    },
    outline: {
      backgroundColor: 'transparent',
      borderColor: colors.accent,
    },
    // A solid grey-brown rather than a faded button, so the label stays readable
    disabled: {
      backgroundColor: colors.disabledFill,
      borderColor: colors.disabledFill,
    },
    labelDisabled: {
      color: colors.disabledText,
    },
    contentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      alignSelf: 'stretch',
      justifyContent: 'center',
    },
    icon: {
      justifyContent: 'center',
      alignItems: 'center',
    },
    label: {
      fontSize: 16,
      fontWeight: '600',
      color: colors.text,
      flexShrink: 1,
      textAlign: 'center',
    },
    labelSm: {
      fontSize: 14,
    },
    labelLg: {
      fontSize: 18,
    },
    labelOnPrimary: {
      color: colors.onAccent,
    },
    labelOnSecondary: {
      color: colors.text,
    },
    labelOnOutline: {
      color: colors.accentText,
    },
  });
};
