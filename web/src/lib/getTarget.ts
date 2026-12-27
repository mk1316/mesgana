import { locales } from '@/i18n/config';
import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/site';

// Link previews and search engines. Many of them name a phone they are not.
// Whole names only: "bot" alone would catch Cubot, an Android phone, and "Pinterest" or
// "Instagram" alone would catch people who opened the link inside those apps.
const CRAWLERS = new RegExp(
  [
    'Googlebot',
    'AdsBot-Google',
    'Storebot-Google',
    'Google-InspectionTool',
    'GoogleOther',
    'bingbot',
    'BingPreview',
    'DuckDuckBot',
    'YandexBot',
    'Baiduspider',
    'PetalBot',
    'Applebot',
    'Twitterbot',
    'TelegramBot',
    'facebookexternalhit',
    'facebookcatalog',
    'Facebot',
    'meta-externalagent',
    'meta-externalfetcher',
    'WhatsApp/',
    'Slackbot',
    'Slack-ImgProxy',
    'Discordbot',
    'LinkedInBot',
    'Pinterestbot',
    'Pinterest/0\\.',
    'redditbot',
    'SkypeUriPreview',
    'Embedly',
    'Iframely',
    'Amazonbot',
    'Bytespider',
    'GPTBot',
    'OAI-SearchBot',
    'ChatGPT-User',
    'ClaudeBot',
    'PerplexityBot',
  ].join('|'),
  'i',
);

/**
 * True for a request that is either Safari on a Mac or an iPad, which says it is a Mac.
 * Every browser on an iPad has Safari's engine (605); Chrome on a Mac says 537 and Firefox nothing.
 */
export function mayBeIPad(userAgent: string): boolean {
  return !CRAWLERS.test(userAgent) && /Macintosh/.test(userAgent) && /AppleWebKit\/60\d/.test(userAgent);
}

/** Where www.mesgana.com/get leads: phones to their own app store, everything else to the home page. */
export function getTarget(userAgent: string, lang: string | null): string {
  if (!CRAWLERS.test(userAgent)) {
    if (/android/i.test(userAgent)) return PLAY_STORE_URL;
    if (/iphone|ipad|ipod/i.test(userAgent)) return APP_STORE_URL;
  }
  return locales.some((locale) => locale === lang) ? `/${lang}` : '/';
}
