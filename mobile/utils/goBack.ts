import { router } from 'expo-router';

/** Back, or to the hymn list when a link opened this screen on its own. */
export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
