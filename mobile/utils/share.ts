import type { Hymn } from '@/data/hymns/types';
import { firstLineOf } from './hymnText';

// Opens the right store for the phone it is tapped on (web/src/app/get/route.ts)
export const SHARE_URL = 'https://www.mesgana.com/get';
const SHARE_URLS = { english: SHARE_URL, amharic: `${SHARE_URL}?lang=am` };

type Language = 'amharic' | 'english';

export function appShareMessage(language: Language): string {
  const intro =
    language === 'amharic' ? 'መስጋና - የአማርኛ SDA መዝሙር' : 'Mesgana - the Amharic SDA hymnal, free and offline';
  return `${intro}\n\n${SHARE_URLS[language]}`;
}

export function hymnShareMessage(hymn: Hymn, language: Language): string {
  const other = language === 'amharic' ? 'english' : 'amharic';
  const title = hymn.title[language] || hymn.title[other];
  const otherTitle = hymn.title[other];
  const heading = `🎵 ${hymn.id}. ${title}${otherTitle && otherTitle !== title ? ` (${otherTitle})` : ''}`;
  const firstVerse = hymn.verses[0];
  const firstLine = firstLineOf(firstVerse?.[language] || firstVerse?.[other] || '');
  return [heading, firstLine && `“${firstLine}…”`, appShareMessage(language)].filter(Boolean).join('\n\n');
}
