export interface Section {
  id: string;
  name: string;
  /** Screens the section uses. Everything they import counts too. */
  entries: string[];
  /** Files left to another section or to `bun test`, so changing them does not rerun this one. */
  except?: string[];
  steps: string[];
}

// `bun test` checks the wording and order of all hymns, and "hymn-text" how they look
const HYMN_TEXT = ['data/hymns/'];

const HOME = 'app/index.tsx';
const HYMN = 'app/hymn/[id].tsx';
const SING = 'app/sing/[id].tsx';
const LAYOUT = 'app/_layout.tsx';

/** The order to test in. "first-run" clears the app, so it goes first. */
export const sections: Section[] = [
  {
    id: 'first-run',
    name: 'First run and language',
    entries: [LAYOUT, 'components/common/LanguageWelcome.tsx'],
    except: HYMN_TEXT,
    steps: [
      'Clear the app: it asks for a language, also when a hymn link opened it',
      'Choose Amharic, close and reopen: still Amharic on every screen, nothing cut off',
      'Clear again and choose English',
      'Update from 1.0.3 in English with a favorite: asked once, and the favorite is still there',
    ],
  },
  {
    id: 'search',
    name: 'Search and recent hymns',
    entries: [HOME],
    except: HYMN_TEXT,
    steps: [
      'Search a number, an Amharic title, an English title, lyrics, and lyrics with other same-sound letters',
      'Search nonsense, spaces only, 0 and 326: a clear "nothing found"',
      'Recent hymns: order, limit, and opening one',
    ],
  },
  {
    id: 'subjects-favourites',
    name: 'Subjects and favourites',
    entries: [HOME, 'components/modals/SubjectsModal.tsx', 'components/common/LikeButton.tsx'],
    except: HYMN_TEXT,
    steps: [
      'Choose a subject, clear it, and filter by recording',
      'Add and remove a favourite from the list and from a hymn',
      'Force-stop and reopen: favourites are still there',
    ],
  },
  {
    id: 'hymn-page',
    name: 'Hymn page',
    entries: [HYMN],
    except: HYMN_TEXT,
    steps: [
      'Next and previous, also at hymns 1 and 325; choose a hymn from the picker',
      'Smallest and largest text size; credits; share text and link',
      'A hymn with a chorus and one without: the chorus is in a tinted box after verse 1',
    ],
  },
  {
    id: 'singing',
    name: 'Full-screen singing',
    entries: [SING],
    except: HYMN_TEXT,
    steps: [
      'Go through every page of a hymn with a chorus: chorus after each verse, first and last arrows off',
      'Swipe, turn the phone, and close: back on the same hymn',
      'The screen stays on past its normal time-out',
    ],
  },
  {
    id: 'audio',
    name: 'Audio',
    entries: [HYMN, SING, 'components/common/AudioBar.tsx', 'hooks/useAudioPlayback.ts'],
    except: HYMN_TEXT,
    steps: [
      'Play, pause, move along, play to the end',
      'Start singing: it keeps playing. Leave the hymn: it stops',
      'A hymn without a recording; aeroplane mode',
    ],
  },
  {
    id: 'settings',
    name: 'Settings',
    entries: ['app/settings.tsx'],
    except: HYMN_TEXT,
    steps: ['Every control changes what it says', 'Close and reopen: every choice is kept', 'Every link opens'],
  },
  {
    id: 'feedback',
    name: 'Feedback form',
    entries: ['app/feedback.tsx'],
    except: HYMN_TEXT,
    steps: [
      'Aeroplane mode first: never send a real message from a test',
      'Empty and very long messages; keyboard does not cover Send',
      'Send offline: a clear error, and the message is still there',
    ],
  },
  {
    id: 'looks',
    name: 'Dark, large text and rotation',
    entries: [HOME, HYMN, SING, 'app/settings.tsx', 'app/feedback.tsx'],
    except: HYMN_TEXT,
    steps: ['Every screen in dark and light', 'Every screen at the largest phone text size', 'Turn the phone where it is allowed'],
  },
  {
    id: 'links-back',
    name: 'Links and going back',
    entries: [LAYOUT, HYMN, SING, 'app/+not-found.tsx', 'utils/navigation.ts', 'utils/goBack.ts', 'hooks/useGoHome.ts'],
    except: HYMN_TEXT,
    steps: [
      'Open mesgana://hymn/5 with the app closed, then a second hymn link over it',
      'Links to hymn 999 and to a page that does not exist',
      'The arrow at the top always goes home; the phone back button',
    ],
  },
  {
    id: 'hymn-text',
    name: 'How hymns look',
    entries: ['data/hymns/index.ts', 'components/common/SingPage.tsx', 'utils/fitText.ts', 'utils/hymnText.ts'],
    steps: [
      'Long lines and verses, page and singing: 84, 106, 211, 280',
      'Choruses with lower voices in brackets: 23, 140, 250',
      'Every hymn whose text changed, if there are only a few',
    ],
  },
];

/** What the phone builds from: a change here can break anything, so it reruns every section. */
export const everywhere = ['app.json', 'package-lock.json', 'metro.config.js', 'plugins/'];
