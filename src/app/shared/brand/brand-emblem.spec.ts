import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrandEmblem } from './brand-emblem';

// Two emblems on one page, to check their ids never collide
@Component({
  imports: [BrandEmblem],
  template: `<app-brand-emblem /><app-brand-emblem />`,
})
class TwoEmblems {}

describe('BrandEmblem', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BrandEmblem, TwoEmblems],
    }).compileComponents();
  });

  // Create one emblem and return its svg
  async function render(decorative = false) {
    const fixture = TestBed.createComponent(BrandEmblem);
    fixture.componentRef.setInput('decorative', decorative);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector('svg') as SVGSVGElement;
  }

  // On its own the emblem is an image named after the restaurant
  it('is a labelled image by default', async () => {
    const svg = await render();
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe("Ahjoomah's Apron, Well-Being Korean Dining");
    expect(svg.hasAttribute('aria-hidden')).toBe(false);
  });

  // Decorative copies stay out of the accessibility tree
  it('hides itself from assistive tech when decorative', async () => {
    const svg = await render(true);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.hasAttribute('role')).toBe(false);
    expect(svg.hasAttribute('aria-label')).toBe(false);
  });

  // The Korean name, English name and tagline are real text
  it('carries both names and the tagline', async () => {
    const text = (await render()).textContent ?? '';
    for (const line of ['아줌마의 앞치마', "Ahjoomah's", 'Apron', 'Well-Being Korean Dining']) {
      expect(text).toContain(line);
    }
  });

  // The hanbok girl is the shared figure, created as SVG so it actually draws
  it('draws the figure inside the emblem', async () => {
    const svg = await render();
    const shape = svg.querySelector('[data-part="plate"] ellipse');
    expect(shape?.namespaceURI).toBe('http://www.w3.org/2000/svg');
  });

  // Each curved line of text follows a path in its own svg, even with two emblems on the page
  it('gives each instance its own arc ids', async () => {
    const fixture = TestBed.createComponent(TwoEmblems);
    await fixture.whenStable();
    const svgs = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('svg'));
    expect(svgs.length).toBe(2);

    const allIds: string[] = [];
    for (const svg of svgs) {
      const ids = Array.from(svg.querySelectorAll('[id]'), (el) => el.id);
      const arcs = Array.from(svg.getElementsByTagName('textPath'));
      expect(arcs.length).toBe(2);
      for (const arc of arcs) {
        expect(ids).toContain(arc.getAttribute('href')?.slice(1));
      }
      allIds.push(...ids);
    }
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  // Filters and clips would be redrawn on every animation frame, so the inline art has none
  it('uses no filters or clip paths', async () => {
    const svg = await render();
    expect(svg.getElementsByTagName('filter').length).toBe(0);
    expect(svg.getElementsByTagName('clipPath').length).toBe(0);
  });
});
