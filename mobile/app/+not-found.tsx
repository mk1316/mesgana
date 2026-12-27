import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import AppButton from '@/components/common/AppButton';
import { useGoHome } from '@/hooks/useGoHome';
import { useAppStore } from '@/store/appStore';
import { getColors } from '@/utils/colors';

export default function NotFoundScreen() {
  const systemColorScheme = useColorScheme();
  const { language, theme } = useAppStore();
  const colors = getColors((theme || systemColorScheme) === 'dark');
  const goHome = useGoHome();
  const amharic = language === 'amharic';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Text style={[styles.text, { color: colors.text }]} accessibilityRole="header">
        {amharic ? 'ይህ ገጽ አልተገኘም' : 'Page not found'}
      </Text>
      <AppButton
        label={amharic ? 'ወደ መዝሙሮቹ ይመለሱ' : 'Back to the hymns'}
        variant="primary"
        onPress={() => goHome()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 20 },
  text: { fontSize: 20, fontWeight: '600', textAlign: 'center' },
});
