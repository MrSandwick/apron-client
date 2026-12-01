// Which section is being read, from the viewport top of each section in page order and the bottom
// of the last one: the last section whose top has reached the line under the sticky bars. -1 above
// the first section, and again once the lists have ended above that line, so nothing is claimed
// over the blocks that follow. At the bottom of a page too short for that, the last section wins.
export function pickActive(
  tops: readonly number[],
  end: number,
  line: number,
  atBottom: boolean,
): number {
  if (end <= line) return -1;
  if (atBottom) return tops.length - 1;
  return tops.reduce((active, top, i) => (top <= line ? i : active), -1);
}
