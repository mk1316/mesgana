import { useState, useEffect, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus, type AudioPlayer, type AudioStatus } from 'expo-audio';
import posthog, { trackFunnel, trackError } from '@/posthog/posthog';
import { createListening } from '@/utils/listening';

// Recordings are inside the app, so anything near this long means something is wrong
const LOAD_LIMIT_MS = 10_000;
const START_LIMIT_MS = 5_000;
const READY_CHECK_MS = 100;

type StopReason = 'button' | 'left_hymn' | 'left_app';

interface UseAudioPlaybackProps {
  audioSource: any; // require() result
  hymnId: string;
  isInUse: boolean; // false while another screen covers the hymn
}

interface UseAudioPlaybackReturn {
  isPlaying: boolean;
  isLoading: boolean;
  progress: number; // 0-1
  duration: number; // milliseconds
  position: number; // milliseconds
  play: () => Promise<void>;
  pause: () => Promise<void>;
  seek: (progress: number) => Promise<void>;
  error: string | null;
}

/**
 * The player's status. On iPhone the player says only once that a recording is ready, and that can
 * come before anything is listening, so the player is also asked directly until it is ready.
 */
function usePlayerStatus(player: AudioPlayer, hasSource: boolean): AudioStatus {
  const reported = useAudioPlayerStatus(player);
  const [asked, setAsked] = useState<AudioStatus | null>(null);
  const isReported = reported.id === player.id && reported.isLoaded;

  useEffect(() => {
    if (!hasSource || isReported) return;
    const check = () => {
      if (!player.isLoaded) return;
      clearInterval(timer);
      setAsked(player.currentStatus);
    };
    const timer = setInterval(check, READY_CHECK_MS);
    check();
    return () => clearInterval(timer);
  }, [player, hasSource, isReported]);

  return !isReported && asked?.id === player.id ? asked : reported;
}

export function useAudioPlayback({ audioSource, hymnId, isInUse }: UseAudioPlaybackProps): UseAudioPlaybackReturn {
  const [error, setError] = useState<string | null>(null);
  const hasTrackedCompletion = useRef(false);

  // Create audio player with the source
  const player = useAudioPlayer(audioSource, {
    updateInterval: 100, // More frequent updates for smooth progress bar
  });

  // Get real-time status updates
  const status = usePlayerStatus(player, !!audioSource);

  // Convert status to our expected format
  const isPlaying = status.playing;
  // Not "isBuffering": iPhone can report it for a paused recording that is ready, and never take it back
  const isLoading = !status.isLoaded;
  const progress = status.duration > 0 ? status.currentTime / status.duration : 0;
  const duration = status.duration * 1000; // Convert to milliseconds
  const position = status.currentTime * 1000; // Convert to milliseconds

  // One hymn's failure says nothing about the next one
  useEffect(() => setError(null), [hymnId]);

  // The latest status, for what runs after the page or the recording has changed
  const latest = useRef(status);
  latest.current = status;

  // How long the recording takes to be ready, and whether it ever is
  const loadMs = useRef<number | null>(null);
  const loadStarted = useRef(0);
  const isReady = status.isLoaded && status.id === player.id;
  useEffect(() => {
    if (!audioSource) return;
    loadMs.current = null;
    loadStarted.current = Date.now();
    const timer = setTimeout(() => {
      if (loadMs.current !== null || AppState.currentState !== 'active') return;
      trackError('audio_load_failed', 'Recording was not ready in time', {
        hymn_id: hymnId,
        playback_state: latest.current.playbackState,
      });
    }, LOAD_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [player]);
  useEffect(() => {
    if (isReady && loadMs.current === null) loadMs.current = Date.now() - loadStarted.current;
  }, [isReady, player]);

  // From tapping play to hearing it
  const playTapped = useRef(0);
  const startTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stopWaitingForStart = () => {
    playTapped.current = 0;
    clearTimeout(startTimer.current);
  };
  useEffect(() => {
    if (!isPlaying || !playTapped.current) return;
    posthog.capture('audio_started', {
      hymn_id: hymnId,
      start_ms: Date.now() - playTapped.current,
      load_ms: loadMs.current,
    });
    stopWaitingForStart();
  }, [isPlaying]);

  // How much is heard, and why it stops
  const listening = useRef(createListening()).current;
  const lengthHeard = useRef(0); // of the recording being heard, not one just switched to
  useEffect(() => {
    if (!isPlaying) return;
    listening.at(status.currentTime);
    lengthHeard.current = status.duration;
  }, [isPlaying, status.currentTime]);

  const reportStop = (reason: StopReason) => {
    stopWaitingForStart();
    const listened = listening.stop();
    if (!listened) return false;
    if (reason !== 'button' && listened.heard === 0) return true;
    const seconds = lengthHeard.current;
    const percent = seconds > 0 ? Math.round((listened.position / seconds) * 100) : 0;
    posthog.capture('audio_paused', {
      hymn_id: listened.hymnId,
      action: 'pause',
      reason,
      position_seconds: Math.round(listened.position),
      position_percent: percent,
      duration_seconds: Math.round(seconds),
      listened_percent: percent,
      listened_seconds: Math.round(listened.heard),
      skips: listened.skips,
    });
    return true;
  };

  // Another hymn, or the page closing
  useEffect(() => () => { reportStop('left_hymn'); }, [player]);

  // The phone pauses the recording when the app is left, and carries on when it is back
  useEffect(() => {
    let wasPlaying = false;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        wasPlaying = reportStop('left_app');
      } else if (state === 'active' && wasPlaying) {
        wasPlaying = false;
        listening.start(hymnId, latest.current.currentTime);
      }
    });
    return () => subscription.remove();
  }, [player, hymnId]);

  // Handle track completion
  useEffect(() => {
    if (status.didJustFinish || (status.duration > 0 && status.currentTime >= status.duration - 0.1)) {
      // Track completion only once per play
      if (!hasTrackedCompletion.current) {
        hasTrackedCompletion.current = true;
        const listened = listening.stop();
        posthog.capture('audio_completed', {
          hymn_id: hymnId,
          duration_seconds: Math.round(status.duration),
          completed_naturally: true,
          listened_seconds: listened ? Math.round(listened.heard) : null,
          skips: listened?.skips ?? null,
        });
      }
      // Reset to beginning and pause
      player.seekTo(0);
      player.pause();
    }
  }, [status.didJustFinish, status.currentTime, status.duration, player, hymnId]);

  const play = useCallback(async () => {
    try {
      setError(null);
      hasTrackedCompletion.current = false; // Reset completion tracking
      stopWaitingForStart();
      playTapped.current = Date.now();
      startTimer.current = setTimeout(() => {
        if (!playTapped.current || AppState.currentState !== 'active') return;
        playTapped.current = 0;
        trackError('audio_start_failed', 'Recording did not start', {
          hymn_id: hymnId,
          playback_state: latest.current.playbackState,
        });
      }, START_LIMIT_MS);
      player.play();
      listening.start(hymnId, status.currentTime);
      posthog.capture('audio_played', {
        hymn_id: hymnId,
        action: 'play',
        position_seconds: Math.round(status.currentTime),
        position_percent: Math.round(progress * 100),
        duration_seconds: Math.round(status.duration),
        is_resuming: status.currentTime > 0.5,
      });
      trackFunnel('AUDIO_PLAYED', { hymn_id: hymnId });
    } catch (err) {
      console.error('Error playing audio:', err);
      stopWaitingForStart();
      setError('Failed to play audio');
      trackError('audio_play_failed', err as Error, { hymn_id: hymnId });
    }
  }, [player, hymnId, status.currentTime, status.duration, progress]);

  const stop = useCallback(async (reason: StopReason) => {
    try {
      player.pause();
      reportStop(reason);
    } catch (err) {
      console.error('Error pausing audio:', err);
      setError('Failed to pause audio');
      trackError('audio_pause_failed', err as Error, { hymn_id: hymnId });
    }
  }, [player, hymnId]);
  const pause = useCallback(() => stop('button'), [stop]);

  // Nothing plays on behind another screen. "isPlaying" matters too: a recording that was paused
  // by leaving the app starts again on return, even if a link has just opened another hymn.
  useEffect(() => {
    if (!isInUse && isPlaying) stop('left_hymn');
  }, [isInUse, isPlaying]);

  const seek = useCallback(async (progressValue: number) => {
    if (!status.isLoaded || !status.duration) {
      return;
    }
    
    try {
      // Clamp and snap to avoid minuscule residuals near 0
      const clamped = Math.max(0, Math.min(1, progressValue));
      const snapThreshold = 0.01; // 1%
      const snapped = clamped <= snapThreshold ? 0 : clamped;
      const positionSeconds = snapped * status.duration;
      listening.skipped(positionSeconds);
      await player.seekTo(positionSeconds);
    } catch (err) {
      console.error('Error seeking audio:', err);
      setError('Failed to seek audio');
      trackError('audio_seek_failed', err as Error, { hymn_id: hymnId });
    }
  }, [player, status.isLoaded, status.duration, hymnId]);

  return {
    isPlaying,
    isLoading,
    progress,
    duration,
    position,
    play,
    pause,
    seek,
    error,
  };
}
