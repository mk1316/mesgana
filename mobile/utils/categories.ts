import type { Language } from '@/store/appStore';

// The English names are the keys in the hymn data, so only the label changes
const AMHARIC: Record<string, string> = {
  Favorites: 'ተወዳጆች',
  Praise: 'ምስጋና',
  Worship: 'ስግደት',
  Revival: 'መነቃቃት',
  Repentance: 'ንሥሐ',
  Prayer: 'ጸሎት',
  'Christian Living': 'የክርስቲያን ኑሮ',
  Consecration: 'ራስን ቀድሶ መስጠት',
  Work: 'ሥራ',
  People: 'ሕዝብ',
  Loyalty: 'ታማኝነት',
  Hope: 'ተስፋ',
  Happiness: 'ደስታ',
  Peace: 'ሰላም',
  Love: 'ፍቅር',
  Salvation: 'መድህን',
  Cross: 'መስቀል',
  Sabbath: 'ሰንበት',
  "God's Word": 'የእግዚአብሔር ቃል',
  'Christian Warfare': 'የክርስቲያን ተጋድሎ',
  Judgment: 'ፍርድ',
  'Second Coming': 'ዳግም ምፅአት',
  'Heavenly Home': 'የሰማይ ቤት',
  'Young People': 'ወጣቶች',
  Nature: 'ተፈጥሮ',
  "Children's Songs": 'የልጆች መዝሙር',
  Wedding: 'ጋብቻ',
  Christmas: 'ልደት',
  Trust: 'መታመን',
  Ordinances: 'ቁርባን',
  Resurrection: 'ትንሣኤ',
  Farewell: 'መሰናበቻ',
};

export const categoryLabel = (category: string, language: Language): string =>
  (language === 'amharic' && AMHARIC[category]) || category;
