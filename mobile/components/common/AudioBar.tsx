import React, { useRef, useState } from 'react';
import { ActivityIndicator, PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Play, Pause } from 'lucide-react-native';
import { useAppStore } from '@/store/appStore';
import { getColors } from '@/utils/colors';

export interface AudioBarProps {
  isDark: boolean;
  isPlaying: boolean;
  isLoading: boolean;
  hasError: boolean;
  onTogglePlay: () => void;
  position: number; // milliseconds
  duration: number; // milliseconds
  onSeek: (progress: number) => void; // 0..1
}

const STEP_MS = 10_000;

const STRINGS = {
  english: {
    play: 'Play recording',
    pause: 'Pause recording',
    position: 'Position in the recording',
    of: (now: string, total: string) => `${now} of ${total}`,
    error: 'Could not play the recording',
  },
  amharic: {
    play: 'ቅጂውን ያጫውቱ',
    pause: 'ቅጂውን ያቁሙ',
    position: 'የቅጂው ቦታ',
    of: (now: string, total: string) => `${now} ከ ${total}`,
    error: 'ቅጂውን ማጫወት አልተቻለም',
  },
};

const formatTime = (ms: number) => {
  const seconds = Math.floor((ms || 0) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
};

const clamp = (value: number) => Math.max(0, Math.min(1, value || 0));

export default function AudioBar(props: AudioBarProps) {
  const { isDark, isPlaying, isLoading, hasError, onTogglePlay, position, duration, onSeek } = props;
  const styles = createStyles(isDark);
  const colors = getColors(isDark);
  const t = STRINGS[useAppStore((state) => state.language)];

  // While a finger is on the bar, show where it is; jump there when it lifts
  const [dragged, setDragged] = useState<number | null>(null);
  const trackRef = useRef<View>(null);
  const track = useRef({ x: 0, width: 0 });
  const seekRef = useRef(onSeek);
  seekRef.current = onSeek;

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (event) => {
        const { pageX } = event.nativeEvent;
        trackRef.current?.measure((_x, _y, width, _height, trackX) => {
          track.current = { x: trackX, width };
          setDragged(clamp((pageX - trackX) / width));
        });
      },
      onPanResponderMove: (event) => {
        const { x, width } = track.current;
        if (width) setDragged(clamp((event.nativeEvent.pageX - x) / width));
      },
      onPanResponderRelease: (event) => {
        const { x, width } = track.current;
        if (width) seekRef.current(clamp((event.nativeEvent.pageX - x) / width));
        setDragged(null);
      },
      onPanResponderTerminate: () => setDragged(null),
    })
  ).current;

  const progress = dragged ?? clamp(position / duration);
  const shownPosition = dragged === null ? position : dragged * duration;

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={styles.playButton}
        activeOpacity={0.8}
        onPress={onTogglePlay}
        disabled={isLoading}
        accessibilityRole="button"
        accessibilityLabel={isPlaying ? t.pause : t.play}
        accessibilityState={{ busy: isLoading, disabled: isLoading }}
      >
        {isLoading ? (
          <ActivityIndicator color={colors.onAccent} />
        ) : isPlaying ? (
          <Pause size={22} color={colors.onAccent} />
        ) : (
          <Play size={22} color={colors.onAccent} />
        )}
      </TouchableOpacity>

      {hasError ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">{t.error}</Text>
      ) : (
        <>
          <Text style={styles.time} maxFontSizeMultiplier={1.4}>{formatTime(shownPosition)}</Text>
          <View
            ref={trackRef}
            style={styles.touchArea}
            {...panResponder.panHandlers}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t.position}
            accessibilityValue={{ text: t.of(formatTime(position), formatTime(duration)) }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(event) => {
              const step = event.nativeEvent.actionName === 'increment' ? STEP_MS : -STEP_MS;
              if (duration) onSeek(clamp((position + step) / duration));
            }}
          >
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${progress * 100}%` }]} />
            </View>
            <View style={[styles.thumb, { left: `${progress * 100}%` }]} />
          </View>
          <Text style={styles.time} maxFontSizeMultiplier={1.4}>{formatTime(duration)}</Text>
        </>
      )}
    </View>
  );
}

const THUMB = 16;

const createStyles = (isDark: boolean) => {
  const colors = getColors(isDark);
  return StyleSheet.create({
    container: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
    playButton: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.accentFill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    time: { fontSize: 13, color: colors.secondary, fontVariant: ['tabular-nums'] },
    touchArea: { flex: 1, height: 48, justifyContent: 'center' },
    track: { height: 6, borderRadius: 3, backgroundColor: colors.track, overflow: 'hidden' },
    fill: { height: 6, backgroundColor: colors.accent },
    thumb: {
      position: 'absolute',
      width: THUMB,
      height: THUMB,
      borderRadius: THUMB / 2,
      marginLeft: -THUMB / 2,
      backgroundColor: colors.accent,
    },
    error: { flex: 1, fontSize: 15, color: colors.errorText },
  });
};
