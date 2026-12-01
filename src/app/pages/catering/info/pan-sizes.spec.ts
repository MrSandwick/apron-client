import { TestBed } from '@angular/core/testing';
import { PanSizes } from './pan-sizes';

async function mount(): Promise<HTMLElement> {
  const fixture = TestBed.createComponent(PanSizes);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('PanSizes', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PanSizes] }).compileComponents();
  });

  // The paragraph beside it carries the facts, so the picture is decoration
  it('is hidden from assistive tech', async () => {
    const el = await mount();
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });

  // Nine people for the quart pan, eighteen for the full tray
  it('draws the people each pan serves', async () => {
    const el = await mount();
    expect(el.querySelectorAll('[data-person="quart"]').length).toBe(9);
    expect(el.querySelectorAll('[data-person="tray"]').length).toBe(18);
  });

  // Both pans are captioned with their size
  it('captions both sizes', async () => {
    const el = await mount();
    const captions = Array.from(el.querySelectorAll('p'), (p) => p.textContent?.trim());
    expect(captions).toEqual(['4.25 qt', '8.5 qt']);
  });
});
