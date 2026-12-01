import { pickActive } from './section-spy';

describe('pickActive', () => {
  const line = 133;

  // Nothing is lit while the reader is still above the price lists
  it('returns -1 above the first section', () => {
    expect(pickActive([500, 900, 1300], 1700, line, false)).toBe(-1);
  });

  // The last section whose top has passed the line is the one being read
  it('picks the section under the line', () => {
    expect(pickActive([-600, 40, 500], 900, line, false)).toBe(1);
  });

  // A section counts as soon as its top touches the line
  it('counts a section exactly on the line', () => {
    expect(pickActive([-600, -200, line], 600, line, false)).toBe(2);
  });

  // The last list stays lit while any of it still shows under the bars
  it('keeps the last section until its end passes the line', () => {
    expect(pickActive([-900, -500, -200], line + 1, line, false)).toBe(2);
  });

  // The info and closing blocks belong to no list, so nothing is lit over them
  it('returns -1 once the last list has ended above the line', () => {
    expect(pickActive([-1200, -800, -500], line, line, false)).toBe(-1);
    expect(pickActive([-1800, -1400, -1100], -600, line, false)).toBe(-1);
  });

  // Reaching the end of the page does not bring a pill back
  it('stays at -1 at the bottom of the page past the lists', () => {
    expect(pickActive([-1800, -1400, -1100], -600, line, true)).toBe(-1);
  });

  // On a screen too tall for the last list to reach the line, it still lights up at the end
  it('picks the last section at the bottom of a page it cannot scroll past', () => {
    expect(pickActive([-900, -300, 400], 800, line, true)).toBe(2);
  });

  // No sections, nothing to light
  it('returns -1 for an empty list', () => {
    expect(pickActive([], Infinity, line, false)).toBe(-1);
    expect(pickActive([], Infinity, line, true)).toBe(-1);
  });
});
