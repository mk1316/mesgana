import { useNavigationState, useRoute } from '@react-navigation/native';
import { isHymnInUse } from '@/utils/navigation';

/** False once anything but its own singing page covers this hymn page. Not affected by leaving the app. */
export function useHymnInUse(hymnId: string): boolean {
  const { key } = useRoute();
  return useNavigationState((state) => isHymnInUse(state.routes, key, hymnId));
}
