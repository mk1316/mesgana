/** One palette for every screen. All text pairs meet a 4.5:1 contrast ratio. */
export const getColors = (isDark: boolean) => ({
  background: isDark ? '#1C1C1C' : '#F5F2E8',
  card: isDark ? '#2D2D2D' : '#FFFFFF',
  subtle: isDark ? '#404040' : '#F0EADD',
  border: isDark ? '#404040' : '#E8E0D0',
  strongBorder: isDark ? '#8A7A62' : '#A08C6C',
  text: isDark ? '#FFFFFF' : '#333333',
  secondary: isDark ? '#D6BFA2' : '#70583F',
  accent: '#D2691E', // icons, hearts, lines: not for text
  accentText: isDark ? '#E8A06A' : '#A34E12',
  accentFill: '#AD4F0D',
  onAccent: '#FFFFFF', // text and icons on accentFill
  softText: isDark ? '#DDDDDD' : '#4A4034',
  inset: isDark ? '#1F1F1F' : '#F7F4EC', // rows and tags inside a card
  chorusFill: isDark ? '#3A2A1E' : '#FAE8CF', // the box behind a chorus
  track: isDark ? '#888888' : '#96876E', // the part of a recording not played yet
  disabledFill: isDark ? '#404040' : '#E8E0D0',
  disabledText: isDark ? '#C9C0B2' : '#6B5A42',
  errorText: isDark ? '#FFB4A8' : '#9C2B1B',
  errorFill: isDark ? '#3D2320' : '#FBE9E5',
});
