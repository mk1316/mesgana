import { CommonActions } from '@react-navigation/native';
import { useNavigation } from 'expo-router';
import { homeRoutes } from '@/utils/navigation';

/**
 * Goes to the hymn list from anywhere, also when a shared link opened this screen on its own or
 * over another one. router.dismissTo('/') then swaps only the top screen and leaves the rest hidden below.
 */
export function useGoHome() {
  const navigation = useNavigation();
  return (params?: { subject: string; at: string }) =>
    navigation.dispatch((state) =>
      CommonActions.reset({ ...state, index: 0, routes: homeRoutes(state.routes, params) })
    );
}
