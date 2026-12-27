export const LINE_HEIGHT = 1.4;
const MAX_SIZE = 56;
const MIN_SIZE = 12;
// How much bigger the text must get before breaking a lyric line in two is worth it
const WORTH_WRAPPING = 1.3;

/**
 * The largest text size that shows every line inside the given space.
 * `lineWidths` are the widths of the lyric lines when set at size 1.
 */
export function fitTextSize(lineWidths: number[], width: number, height: number): number {
  if (lineWidths.length === 0 || width <= 0 || height <= 0) return MIN_SIZE;

  const fits = (size: number, wrap: boolean) => {
    const rows = lineWidths.reduce((sum, line) => sum + Math.max(1, Math.ceil((line * size) / width)), 0);
    return (wrap || rows === lineWidths.length) && rows * size * LINE_HEIGHT <= height;
  };
  const largest = (wrap: boolean) => {
    let size = MAX_SIZE;
    while (size > MIN_SIZE && !fits(size, wrap)) size -= 1;
    return size;
  };

  const whole = largest(false);
  const wrapped = largest(true);
  return wrapped >= whole * WORTH_WRAPPING ? wrapped : whole;
}
