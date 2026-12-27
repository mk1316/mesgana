import React from 'react';
import { Platform, TextInput, type TextInputProps } from 'react-native';
import { getColors } from '@/utils/colors';

interface AppTextInputProps extends TextInputProps {
  isDark: boolean;
  ref?: React.Ref<TextInput>;
}

/** A text field with the brand color for its cursor and selection. */
export default function AppTextInput({ isDark, ...props }: AppTextInputProps) {
  const { accent, secondary } = getColors(isDark);
  return (
    <TextInput
      placeholderTextColor={secondary}
      cursorColor={accent}
      selectionHandleColor={accent}
      // iOS makes the highlight see-through itself; Android paints the color as it is
      selectionColor={Platform.OS === 'ios' ? accent : `${accent}59`}
      {...props}
    />
  );
}
