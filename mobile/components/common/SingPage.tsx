import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getColors } from '@/utils/colors';
import { fitTextSize, LINE_HEIGHT } from '@/utils/fitText';

const MARGIN = 12; // around the page
const PADDING_X = 20;
const PADDING_Y = 10;
const MEASURE_SIZE = 40;

interface SingPageProps {
  text: string;
  isChorus: boolean;
  isDark: boolean;
  width: number;
  height: number;
}

/** One verse or chorus, with the text as large as the page allows. */
export default function SingPage({ text, isChorus, isDark, width, height }: SingPageProps) {
  const styles = createStyles(isDark);
  const [lineWidths, setLineWidths] = useState<number[] | null>(null);
  // Words don't break exactly where the estimate says, so the result is checked and nudged down
  const [nudge, setNudge] = useState(1);

  const textWidth = width - 2 * (MARGIN + PADDING_X);
  const textHeight = height - MARGIN - 2 * PADDING_Y;
  const size = lineWidths ? fitTextSize(lineWidths, textWidth, textHeight) * nudge : MEASURE_SIZE;

  return (
    <View style={{ width, height, paddingHorizontal: MARGIN, paddingBottom: MARGIN }}>
      <View style={[styles.page, isChorus && styles.chorus]}>
        {isChorus && <View style={styles.chorusBar} />}
        <View style={styles.textArea}>
          {lineWidths ? (
            // The text already fills the page, so the phone's own text size is not added on top
            <Text
              allowFontScaling={false}
              style={[styles.text, { fontSize: size, lineHeight: size * LINE_HEIGHT }]}
              onLayout={({ nativeEvent }) => {
                if (nativeEvent.layout.height > textHeight + 1 && nudge > 0.5) setNudge(nudge * 0.93);
              }}
            >
              {text}
            </Text>
          ) : (
            <View style={styles.measure} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Text
                allowFontScaling={false}
                style={[styles.text, { fontSize: MEASURE_SIZE }]}
                onTextLayout={({ nativeEvent }) =>
                  setLineWidths(nativeEvent.lines.map((line) => (line.width * 1.02) / MEASURE_SIZE))
                }
              >
                {text}
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const createStyles = (isDark: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    page: { flex: 1, borderRadius: 14, overflow: 'hidden', paddingHorizontal: PADDING_X, paddingVertical: PADDING_Y },
    chorus: { backgroundColor: colors.chorusFill },
    chorusBar: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 6, backgroundColor: colors.accent },
    textArea: { flex: 1, justifyContent: 'center' },
    text: { color: colors.text, fontWeight: '500' },
    // Wide enough that no lyric line is broken while it is measured
    measure: { position: 'absolute', width: 5000, opacity: 0 },
  });
};
