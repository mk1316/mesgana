import { APP_STORE_URL, PLAY_STORE_URL } from '@/lib/site';

const en = {
  title: 'Mesgana - The Amharic SDA Hymnal',
  ios: { small: 'Download on the', name: 'App Store' },
  android: { small: 'Get it on', name: 'Google Play' },
  home: 'Go to the Mesgana home page',
};
const am = {
  title: 'መስጋና - የአማርኛ SDA መዝሙር',
  ios: { small: 'በነፃ ያውርዱ', name: 'App Store' },
  android: { small: 'በነፃ ያውርዱ', name: 'Google Play' },
  home: 'ወደ መስጋና መነሻ ገጽ ይሂዱ',
};

/**
 * Only the browser itself knows whether it is an iPad: Macs have no touch screen.
 * A Mac goes on to the home page before anything is drawn. The links are for browsers without
 * JavaScript, and for coming back from the App Store.
 */
export function macOrIPadPage(home: string, lang: string | null): string {
  const isAmharic = lang === 'am';
  const text = isAmharic ? am : en;
  const store = (url: string, { small, name }: { small: string; name: string }) =>
    `<p><a href="${url}">${name}</a> · ${small}</p>`;

  return `<!DOCTYPE html>
<html lang="${isAmharic ? 'am' : 'en'}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${text.title}</title>
<script>location.replace(navigator.maxTouchPoints > 1 ? '${APP_STORE_URL}' : '${home}')</script>
<noscript><meta http-equiv="refresh" content="8;url=${home}"></noscript>
<style>body{margin:15vh auto;max-width:30rem;padding:0 1.5rem;background:#FFF8E7;color:#2B1B0E;font:1.25rem/1.6 system-ui,sans-serif}a{color:#A34A0A}</style>
</head>
<body>
${store(APP_STORE_URL, text.ios)}
${store(PLAY_STORE_URL, text.android)}
<p><a href="${home}">${text.home}</a></p>
</body>
</html>
`;
}
