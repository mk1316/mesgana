import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Language = 'amharic' | 'english';
export type Theme = 'light' | 'dark' | null;

interface ReviewState {
  appOpenCount: number;
  hymnsViewedCount: number;
  lastReviewPrompt: number | null;
  reviewPromptCount: number;
}

interface AppState {
  language: Language;
  languageChosen: boolean; // false until the language screen is answered
  theme: Theme;
  favorites: string[];
  recentHymns: string[]; // newest first
  fontSize: number;
  review: ReviewState;
  setLanguage: (language: Language) => void;
  setTheme: (theme: Theme) => void;
  setFontSize: (fontSize: number) => void;
  toggleFavorite: (hymnId: string) => void;
  addRecentHymn: (hymnId: string) => void;
  incrementAppOpens: () => void;
  incrementHymnsViewed: () => void;
  recordReviewPrompt: () => void;
}

// What a new install starts with, and what Reset goes back to
export const DEFAULT_SETTINGS: { theme: Theme; fontSize: number } = {
  theme: null, // follow the phone
  fontSize: 20,
};

const MAX_RECENT = 10;

// Until the saved data has been read, the store holds defaults. Writing then would
// replace the user's favorites and settings, so early writes are dropped.
let savedDataRead = false;
const storage = {
  getItem: async (name: string) => {
    const value = await AsyncStorage.getItem(name);
    try {
      if (value) JSON.parse(value);
    } catch {
      // Damaged for good, so trying again won't help: put it aside and start fresh
      await AsyncStorage.setItem(`${name}-damaged`, value!);
      return null;
    }
    return value;
  },
  setItem: async (name: string, value: string) => {
    if (savedDataRead) await AsyncStorage.setItem(name, value);
  },
  removeItem: (name: string) => AsyncStorage.removeItem(name),
};

// A failed read is tried again after these waits. After the last one the app works
// from defaults and saves nothing, so the saved data is still there next time.
const RETRY_DELAYS = [300, 1000, 3000];
let failedReads = 0;

/** What the user did before the saved data could be read, added to that data. */
function withEarlyChanges(saved: AppState, early: AppState): Partial<AppState> {
  return {
    language: early.language === 'english' ? saved.language : early.language,
    theme: early.theme === DEFAULT_SETTINGS.theme ? saved.theme : early.theme,
    fontSize: early.fontSize === DEFAULT_SETTINGS.fontSize ? saved.fontSize : early.fontSize,
    favorites: [...new Set([...saved.favorites, ...early.favorites])],
    recentHymns: [...new Set([...early.recentHymns, ...saved.recentHymns])].slice(0, MAX_RECENT),
    review: saved.review === early.review ? saved.review : {
      appOpenCount: saved.review.appOpenCount + early.review.appOpenCount,
      hymnsViewedCount: saved.review.hymnsViewedCount + early.review.hymnsViewedCount,
      lastReviewPrompt: early.review.lastReviewPrompt ?? saved.review.lastReviewPrompt,
      reviewPromptCount: saved.review.reviewPromptCount + early.review.reviewPromptCount,
    },
  };
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      language: 'english',
      languageChosen: true,
      theme: DEFAULT_SETTINGS.theme,
      favorites: [],
      recentHymns: [],
      fontSize: DEFAULT_SETTINGS.fontSize,
      review: {
        appOpenCount: 0,
        hymnsViewedCount: 0,
        lastReviewPrompt: null,
        reviewPromptCount: 0,
      },
      setLanguage: (language) => set({ language, languageChosen: true }),
      setTheme: (theme) => set({ theme }),
      setFontSize: (fontSize) => set({ fontSize }),
      toggleFavorite: (hymnId) => set((state) => ({
        favorites: state.favorites.includes(hymnId)
          ? state.favorites.filter(id => id !== hymnId)
          : [...state.favorites, hymnId]
      })),
      addRecentHymn: (hymnId) => set((state) => ({
        recentHymns: [hymnId, ...state.recentHymns.filter(id => id !== hymnId)].slice(0, MAX_RECENT)
      })),
      incrementAppOpens: () => set((state) => ({
        review: { ...state.review, appOpenCount: state.review.appOpenCount + 1 }
      })),
      incrementHymnsViewed: () => set((state) => ({
        review: { ...state.review, hymnsViewedCount: state.review.hymnsViewedCount + 1 }
      })),
      recordReviewPrompt: () => set((state) => ({
        review: {
          ...state.review,
          lastReviewPrompt: Date.now(),
          reviewPromptCount: state.review.reviewPromptCount + 1,
        }
      })),
    }),
    {
      name: 'mobile-storage',
      storage: createJSONStorage(() => storage),
      merge: (saved, current) => {
        // A new install is asked for a language. So is, once, anyone coming from an older
        // version that never asked and is still in English: they may not know they can change it.
        if (!saved) return { ...current, languageChosen: false };
        const previous = saved as Partial<AppState>;
        const merged = { ...current, ...previous };
        const result = savedDataRead ? merged : { ...merged, ...withEarlyChanges(merged, current) };
        return { ...result, languageChosen: previous.languageChosen ?? result.language === 'amharic' };
      },
      // Also called when reading failed, and then the saved data must not be written over
      onRehydrateStorage: () => (_state, error) => {
        if (savedDataRead) return;
        if (!error) {
          savedDataRead = true;
          useAppStore.setState({}); // saves what was changed before the read
        } else if (failedReads < RETRY_DELAYS.length) {
          setTimeout(() => useAppStore.persist.rehydrate(), RETRY_DELAYS[failedReads++]);
        }
      },
    }
  )
);

// Runs the callback once the saved data is in the store. Returns a cleanup function.
export function whenStoreReady(callback: () => void): () => void {
  if (useAppStore.persist.hasHydrated()) {
    callback();
    return () => {};
  }
  return useAppStore.persist.onFinishHydration(callback);
}
