/** What was on the screen for a typed search. */
export interface SearchState {
  query: string;
  results: number;
  filter: string | null;
  outsideFilter: boolean;
}

export interface FinishedSearch extends SearchState {
  searchId: string;
  outcome: 'opened' | 'cleared' | 'left_app';
  hymnId?: string;
  position?: number; // place in the results, from 1
  openNumber: number; // 2 or more: came back and tried another result
  failedQuery: string | null; // the last thing typed in this search that found nothing
}

/**
 * Turns typing into one report per search: what was looked for, and whether a hymn was opened.
 * Someone who opens a second result, or comes back to the app and carries on, adds
 * a report with the same searchId.
 */
export function createSearchSession(
  report: (search: FinishedSearch) => void,
  newId: () => string = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
) {
  let searchId = '';
  let last: SearchState | null = null;
  let failedQuery: string | null = null;
  let opened = 0;
  let reported = false;

  const reset = () => {
    searchId = '';
    last = null;
    failedQuery = null;
    opened = 0;
    reported = false;
  };

  const remember = (state: SearchState) => {
    // Typing something else after opening a hymn is a new search
    if (last && opened > 0 && state.query !== last.query) reset();
    if (!searchId) searchId = newId();
    if (state.results === 0) failedQuery = state.query;
    last = state;
  };

  const gaveUp = (outcome: 'cleared' | 'left_app') => {
    if (!last || opened > 0 || reported) return;
    reported = true;
    report({ ...last, searchId, outcome, openNumber: 0, failedQuery });
  };

  return {
    /** The typing paused. */
    settled(state: SearchState) {
      // Letters left over while deleting are not what was looked for
      const deleting = last && state.query.length <= 2 && last.query.length > 2 && last.query.startsWith(state.query);
      if (deleting) return;
      if (last && state.query !== last.query) reported = false;
      remember(state);
    },
    opened(state: SearchState, hymnId: string, position?: number) {
      remember(state);
      opened += 1;
      report({ ...state, searchId, outcome: 'opened', hymnId, position, openNumber: opened, failedQuery });
    },
    cleared() {
      gaveUp('cleared');
      reset();
    },
    leftApp() {
      gaveUp('left_app');
    },
  };
}
