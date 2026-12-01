import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { CATERING_SECTIONS } from '../catering.data';
import { CateringNav } from './catering-nav';

// Stand-ins for the price sections, since the nav reads their boxes from the page
let sections: HTMLElement[] = [];

async function render(): Promise<ComponentFixture<CateringNav>> {
  const fixture = TestBed.createComponent(CateringNav);
  fixture.componentRef.setInput('sections', CATERING_SECTIONS);
  await fixture.whenStable();
  return fixture;
}

async function mount(): Promise<HTMLElement> {
  return (await render()).nativeElement as HTMLElement;
}

// Lays the lists out 400px tall one after another, with the first one's top at `firstTop`, then
// lets the nav read the scroll
async function scrollListsTo(
  fixture: ComponentFixture<CateringNav>,
  firstTop: number,
): Promise<void> {
  sections.forEach((section, i) => {
    const top = firstTop + i * 400;
    section.getBoundingClientRect = () => ({ top, bottom: top + 400 }) as DOMRect;
  });
  window.dispatchEvent(new Event('scroll'));
  await new Promise((resolve) => requestAnimationFrame(resolve));
  await fixture.whenStable();
}

describe('CateringNav', () => {
  beforeEach(async () => {
    // Router is provided so the section links resolve to hrefs
    await TestBed.configureTestingModule({
      imports: [CateringNav],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  afterEach(() => {
    sections.forEach((section) => section.remove());
    sections = [];
  });

  // One jump link per price section, in page order
  it('links every section in order', async () => {
    const el = await mount();
    const links = Array.from(el.querySelectorAll('[data-testid="catering-nav"] a'));
    expect(links.map((a) => a.getAttribute('href'))).toEqual(
      CATERING_SECTIONS.map((s) => `/catering#${s.id}`),
    );
  });

  // Korean labels are announced as Korean
  it('marks the Korean labels', async () => {
    const el = await mount();
    const labels = Array.from(el.querySelectorAll('a span[lang="ko"]'), (span) =>
      span.textContent?.trim(),
    );
    expect(labels).toEqual(CATERING_SECTIONS.map((s) => s.kr));
  });

  // Nothing is claimed as the current place before the scroll has been read
  it('marks no pill as current at first', async () => {
    const el = await mount();
    expect(el.querySelector('[aria-current]')).toBeNull();
  });

  // The rail is a visual echo of the lit pill
  it('hides the progress rail from assistive tech', async () => {
    const el = await mount();
    const rail = el.querySelector('[data-testid="catering-rail"]');
    expect(rail?.getAttribute('aria-hidden')).toBe('true');
  });

  // The pill follows the list being read and lets go once the lists are scrolled past
  it('lights a pill only while the price lists are being read', async () => {
    sections = CATERING_SECTIONS.map((section) => {
      const stand = document.createElement('div');
      stand.id = section.id;
      document.body.append(stand);
      return stand;
    });
    const fixture = await render();
    const el = fixture.nativeElement as HTMLElement;
    // The test DOM has no layout, so give the bar its height
    const bar = el.querySelector('[data-testid="catering-nav"]') as HTMLElement;
    Object.defineProperty(bar, 'offsetHeight', { configurable: true, value: 61 });
    const current = () =>
      Array.from(el.querySelectorAll('[aria-current="location"]'), (a) => a.getAttribute('href'));
    const fill = () =>
      (el.querySelector('[data-testid="catering-rail-fill"]') as HTMLElement).style;

    // Above the lists
    await scrollListsTo(fixture, 900);
    expect(current()).toEqual([]);
    expect(fill().transform).toBe('scaleX(0)');

    // Reading the last list
    const last = CATERING_SECTIONS.length - 1;
    await scrollListsTo(fixture, -400 * last);
    expect(current()).toEqual([`/catering#${CATERING_SECTIONS[last].id}`]);

    // Past the lists, in the blocks that follow
    await scrollListsTo(fixture, -400 * CATERING_SECTIONS.length - 200);
    expect(current()).toEqual([]);
    expect(fill().transform).toBe('scaleX(1)');
  });
});
