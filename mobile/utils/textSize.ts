// 12 is small, but earlier versions offered it and some people still have it saved
export const TEXT_SIZES = [12, 16, 18, 20, 22, 28, 34];

/** Position of a saved size in the list, or of the nearest one below it. */
export function textSizeIndex(size: number): number {
  return Math.max(0, TEXT_SIZES.findLastIndex((option) => option <= size));
}
