import { TestBed } from '@angular/core/testing';
import { LanternString } from './lantern-string';

async function mount(count: number): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(LanternString);
  fixture.componentRef.setInput('count', count);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('LanternString', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [LanternString] }).compileComponents();
  });

  // The host decides how many hang from the wire
  it('hangs the requested number of lanterns', async () => {
    for (const count of [4, 5]) {
      const el = await mount(count);
      expect(el.querySelectorAll('[data-lantern]').length).toBe(count);
    }
  });

  // Hanging points run left to right and stay inside the box
  it('spaces the lanterns left to right across the box', async () => {
    const el = await mount(5);
    const lefts = Array.from(el.querySelectorAll<HTMLElement>('[data-lantern]'), (lantern) =>
      parseFloat(lantern.style.left),
    );
    expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
    expect(lefts[0]).toBeGreaterThan(0);
    expect(lefts[lefts.length - 1]).toBeLessThan(100);
  });

  // Decoration only
  it('is hidden from assistive tech', async () => {
    const el = await mount(4);
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });
});
