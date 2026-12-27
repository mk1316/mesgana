export interface Listened {
  hymnId: string;
  position: number; // seconds into the recording
  heard: number; // seconds really played, without the parts skipped over
  skips: number;
}

// Positions arrive many times a second, so a bigger step is a jump
const LONGEST_STEP = 2;

/** Counts how much of a recording is heard between play and stop. */
export function createListening() {
  let current: Listened | null = null;

  return {
    start(hymnId: string, position: number) {
      current = { hymnId, position, heard: 0, skips: 0 };
    },
    at(position: number) {
      if (!current) return;
      const step = position - current.position;
      if (step > 0 && step < LONGEST_STEP) current.heard += step;
      current.position = position;
    },
    skipped(position: number) {
      if (!current) return;
      current.position = position;
      current.skips += 1;
    },
    /** What was heard, once: nothing if it was not playing. */
    stop(): Listened | null {
      const listened = current;
      current = null;
      return listened;
    },
  };
}
