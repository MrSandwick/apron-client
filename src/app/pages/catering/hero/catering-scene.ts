import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  inject,
  viewChild,
} from '@angular/core';
import { gsap } from 'gsap';
import { Ahjoomah } from '../../../shared/ahjoomah/ahjoomah';
import { animateMascot } from '../../../shared/ahjoomah/mascot-motion';
import { BrandEmblem } from '../../../shared/brand/brand-emblem';
import { whenMotionAllowed } from '../../../shared/motion';
import { OnScreen } from '../../../shared/on-screen';
import { SkyClouds, driftClouds } from '../../../shared/sky-clouds/sky-clouds';
import { LanternString } from '../decor/lantern-string';
import { PanArt } from '../pan-art/pan-art';

// How far, as a fraction of the header's height, a layer at depth 0 would sink as the header
// scrolls away; nearer layers sink less
const SCROLL_SHIFT = 0.25;
// The header is very tall when stacked on phones, so the height used for that travel is capped
const MAX_TRAVEL_HEIGHT = 560;
// Farthest (px) a layer at depth 1 would shift sideways away from the cursor. The nearest layer
// moves under 8px, inside the 12px the drawing keeps clear at each side on a 320px screen
const POINTER_SHIFT = 12;

// The hero's banquet: Ahjoomah behind a table of foil pans while the delivery van pulls up under
// a string of lanterns. The entrance is plain CSS, so it runs from the first paint with nothing
// shown and then hidden again, and the unanimated markup is the finished picture. With motion
// allowed, scripts add the cloud drift, her idle life, scroll depth and a slight cursor shift.
@Component({
  selector: 'app-catering-scene',
  imports: [Ahjoomah, BrandEmblem, SkyClouds, LanternString, PanArt, OnScreen],
  templateUrl: './catering-scene.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-col' },
})
export class CateringScene implements OnDestroy {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly mascot = viewChild.required(Ahjoomah, { read: ElementRef });
  private media?: gsap.MatchMedia;
  private pointerMedia?: gsap.MatchMedia;
  private visibility?: IntersectionObserver;
  // Cloud tweens, paused while the scene is out of view
  private drift: gsap.core.Tween[] = [];
  private onScreen = true;

  constructor() {
    afterNextRender(() => {
      // Some environments have no matchMedia; the scene then stays as drawn
      if (typeof window.matchMedia !== 'function') return;
      const root = this.host.nativeElement;
      this.media = whenMotionAllowed(() => this.build(root));
      this.pointerMedia = whenMotionAllowed(() => this.followPointer(root), '(pointer: fine)');
      this.watchVisibility(root);
    });
  }

  // Cloud drift, scroll depth and the mascot's idle life; returns what a revert cannot undo
  private build(root: HTMLElement): () => void {
    driftClouds(root);
    this.drift = gsap.getTweensOf(root.querySelectorAll('[data-cloud], [data-cloud] ellipse'));
    this.syncDrift();

    // Only the sky layers sink with scroll; everything standing on the horizon stays put
    const header = root.closest('header') ?? root;
    gsap.utils.toArray<HTMLElement>('[data-drift]', root).forEach((layer) => {
      const depth = Number(layer.dataset['depth'] ?? 0);
      gsap.to(layer, {
        y: () => Math.min(header.offsetHeight, MAX_TRAVEL_HEIGHT) * (1 - depth) * SCROLL_SHIFT,
        ease: 'none',
        scrollTrigger: {
          trigger: header,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
    });

    const mascot = this.mascot().nativeElement as HTMLElement;
    const stopMascot = animateMascot(mascot, { idle: true });
    return () => {
      this.drift = [];
      stopMascot();
    };
  }

  // Desktop pointers: layers ease sideways away from the cursor, nearer ones farther
  private followPointer(root: HTMLElement): () => void {
    const layers = gsap.utils.toArray<HTMLElement>('[data-layer]', root).map((layer) => ({
      depth: Number(layer.dataset['depth'] ?? 0),
      x: gsap.quickTo(layer, 'x', { duration: 1.2, ease: 'power3' }),
    }));
    let frame = 0;
    const onMove = (event: PointerEvent) => {
      if (frame || !this.onScreen) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        // -1 at the left edge of the viewport, 1 at the right
        const offset = (event.clientX / window.innerWidth) * 2 - 1;
        layers.forEach((layer) => layer.x(-offset * layer.depth * POINTER_SHIFT));
      });
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      cancelAnimationFrame(frame);
    };
  }

  private watchVisibility(root: HTMLElement): void {
    if (typeof IntersectionObserver === 'undefined') return;
    this.visibility = new IntersectionObserver((entries) => {
      this.onScreen = entries[entries.length - 1]?.isIntersecting ?? true;
      this.syncDrift();
    });
    this.visibility.observe(root);
  }

  private syncDrift(): void {
    this.drift.forEach((tween) => (this.onScreen ? tween.resume() : tween.pause()));
  }

  ngOnDestroy(): void {
    this.visibility?.disconnect();
    this.media?.revert();
    this.pointerMedia?.revert();
  }
}
