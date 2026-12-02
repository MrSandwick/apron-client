import { gsap } from 'gsap';
import { SoundCue } from '../../shared/sound/ahjoomah-sound';

// Every clickable thing on the table
export type TableItem =
  | 'water'
  | 'utensils'
  | 'stew'
  | 'bottle'
  | 'glass-front'
  | 'glass-back'
  | 'kimchi'
  | 'spinach'
  | 'card';

// The sound each item makes
export const TAP_CUES: Record<TableItem, SoundCue> = {
  water: 'clink',
  utensils: 'clack',
  stew: 'bubble',
  bottle: 'glug',
  'glass-front': 'clink',
  'glass-back': 'clink',
  kimchi: 'plate',
  spinach: 'plate',
  card: 'paper',
};

// The two soju glasses share one animation, since they toast each other
type Move = Exclude<TableItem, 'glass-front' | 'glass-back'> | 'toast';

// What an animation moves: item bodies first, then any effect pieces
interface Stage {
  bodies: Element[];
  fx: (name: string) => Element[];
}

// Everything a click tween writes; clearing it leaves the drawing exactly as authored
const REST = 'transform,transformOrigin,opacity';

// Runs the click animations. Only item bodies and their effect pieces move, never the
// [data-prop] or [data-layer] elements that the intro and parallax own
export class TableTaps {
  // Kills a running animation and puts its pieces back, keyed by animation
  private readonly running = new Map<Move, () => void>();

  play(scene: HTMLElement, item: TableItem): void {
    const move: Move = item === 'glass-front' || item === 'glass-back' ? 'toast' : item;
    // A replay starts again from rest
    this.running.get(move)?.();

    const items = move === 'toast' ? ['glass-front', 'glass-back'] : [move];
    const bodies = items.flatMap((name) =>
      Array.from(scene.querySelectorAll(`[data-item="${name}"] [data-item-body]`)),
    );
    const fx = (name: string) =>
      move === 'toast'
        ? Array.from(scene.querySelectorAll(`[data-${name}]`))
        : bodies.flatMap((body) => Array.from(body.querySelectorAll(`[data-fx="${name}"]`)));
    const moved = [
      ...bodies,
      ...bodies.flatMap((body) => Array.from(body.querySelectorAll('[data-fx]'))),
      ...(move === 'toast' ? fx('spark') : []),
    ];

    const rest = () => gsap.set(moved, { clearProps: REST });
    const tl = gsap.timeline({ onComplete: rest });
    MOVES[move](tl, { bodies, fx });
    this.running.set(move, () => {
      tl.kill();
      rest();
    });
  }

  stop(): void {
    this.running.forEach((reset) => reset());
    this.running.clear();
  }
}

// One distinct animation per item; rotation and scale origins are in each drawing's own units
const MOVES: Record<Move, (tl: gsap.core.Timeline, stage: Stage) => void> = {
  // The glass wobbles on its base while the ice bobs
  water: (tl, { bodies, fx }) => {
    swing(tl, bodies, [-9, 7, -4.5, 2.5, 0], 0.2, 0, { svgOrigin: '0 0' });
    fx('ice').forEach((cube, i) =>
      tl.to(
        cube,
        { y: -6, x: i % 2 ? 2 : -2, duration: 0.2, ease: 'sine.inOut', yoyo: true, repeat: 3 },
        0.05 + i * 0.07,
      ),
    );
  },

  // Chopsticks and spoon lift, rattle against each other and drop back
  utensils: (tl, { bodies, fx }) => {
    tl.to(bodies, { y: -18, svgOrigin: '390 312', duration: 0.18, ease: 'power2.out' }, 0);
    swing(tl, bodies, [-4, 3.5, -2.5, 1.5, 0], 0.08, 0.16, { svgOrigin: '390 312' });
    fx('rattle').forEach((piece, i) =>
      tl.to(
        piece,
        {
          rotation: i % 2 ? 3 : -3,
          y: i % 2 ? 2 : -2,
          transformOrigin: '50% 50%',
          duration: 0.07,
          yoyo: true,
          repeat: 5,
        },
        0.16 + i * 0.03,
      ),
    );
    tl.to(bodies, { y: 0, duration: 0.5, ease: 'bounce.out' }, 0.52);
  },

  // The pot jiggles, lets out a burst of steam and pops bubbles in the broth
  stew: (tl, { bodies, fx }) => {
    swing(tl, bodies, [-3.5, 3, -2.2, 1.4, 0], 0.11, 0, { svgOrigin: '200 262' });
    tl.to(bodies, { scaleX: 1.03, scaleY: 0.95, duration: 0.12, yoyo: true, repeat: 1 }, 0);
    fx('burst').forEach((puff, i) => {
      const at = 0.05 + i * 0.09;
      tl.fromTo(
        puff,
        { y: 8, scale: 0.8, transformOrigin: '50% 100%' },
        { y: -36, scale: 1.4, duration: 1.1, ease: 'sine.out', immediateRender: false },
        at,
      )
        .fromTo(puff, { opacity: 0 }, { opacity: 1, duration: 0.25, immediateRender: false }, at)
        .to(puff, { opacity: 0, duration: 0.7, ease: 'sine.in' }, at + 0.4);
    });
    fx('boil').forEach((bubble, i) =>
      tl.fromTo(
        bubble,
        { scale: 0.2, y: 0, opacity: 1, transformOrigin: '50% 50%' },
        {
          scale: 1.5,
          y: -7,
          opacity: 0,
          duration: 0.35,
          ease: 'power1.out',
          repeat: 1,
          immediateRender: false,
        },
        0.05 + i * 0.11,
      ),
    );
  },

  // The bottle rocks on its base and bubbles rise through the soju
  bottle: (tl, { bodies, fx }) => {
    swing(tl, bodies, [-10, 8, -5.5, 3, -1.5, 0], 0.17, 0, { svgOrigin: '0 0' });
    fx('fizz').forEach((bubble, i) => {
      const at = 0.1 + i * 0.12;
      tl.fromTo(
        bubble,
        { y: 0 },
        { y: -34, duration: 0.8, ease: 'sine.in', immediateRender: false },
        at,
      )
        .fromTo(bubble, { opacity: 0 }, { opacity: 1, duration: 0.15, immediateRender: false }, at)
        .to(bubble, { opacity: 0, duration: 0.25 }, at + 0.55);
    });
  },

  // Both glasses tip toward each other, spark where the rims meet and rock back upright
  toast: (tl, { bodies, fx }) => {
    bodies.forEach((glass, i) => {
      // The front glass sits on the left, so it leans right and the back one leans left
      const lean = i === 0 ? 1 : -1;
      tl.to(
        glass,
        { rotation: 9 * lean, x: 0.5 * lean, svgOrigin: '0 0', duration: 0.24, ease: 'power2.in' },
        0,
      );
      swing(tl, [glass], [-3 * lean, 1.5 * lean, 0], 0.18, 0.3, { svgOrigin: '0 0' });
      tl.to(glass, { x: 0, duration: 0.18 }, 0.3);
    });
    tl.fromTo(
      fx('spark'),
      { scale: 0, rotation: -25, opacity: 1, svgOrigin: '444 234' },
      { scale: 1.2, rotation: 15, duration: 0.18, ease: 'back.out(2)', immediateRender: false },
      0.22,
    ).to(fx('spark'), { scale: 1.6, opacity: 0, duration: 0.28 }, 0.42);
  },

  // The side dishes hop with a squash, each tilting its own way
  kimchi: (tl, { bodies }) => hop(tl, bodies, -6, 24),
  spinach: (tl, { bodies }) => hop(tl, bodies, 6, 20),

  // The card hops off the table and wiggles as it lands
  card: (tl, { bodies }) => {
    tl.to(bodies, { scaleX: 1.04, scaleY: 0.92, transformOrigin: '50% 100%', duration: 0.1 }, 0)
      .to(
        bodies,
        { yPercent: -18, scaleX: 0.98, scaleY: 1.03, duration: 0.22, ease: 'power2.out' },
        0.1,
      )
      .to(bodies, { yPercent: 0, scaleX: 1, scaleY: 1, duration: 0.22, ease: 'power2.in' }, 0.32);
    swing(tl, bodies, [-6, 5, -3.5, 2, 0], 0.12, 0.2);
    tl.to(bodies, { scaleY: 0.94, duration: 0.07 }, 0.54).to(
      bodies,
      { scaleY: 1, duration: 0.4, ease: 'elastic.out(1, 0.45)' },
      0.61,
    );
  },
};

// Tweens through a list of rotations, one eased swing after another
function swing(
  tl: gsap.core.Timeline,
  targets: Element[],
  angles: number[],
  duration: number,
  at: number,
  origin: gsap.TweenVars = {},
): void {
  angles.forEach((rotation, i) =>
    tl.to(targets, { ...origin, rotation, duration, ease: 'sine.inOut' }, at + i * duration),
  );
}

// Squash, jump with a tilt, land with a squash and settle
function hop(tl: gsap.core.Timeline, plate: Element[], tilt: number, height: number): void {
  tl.to(plate, { scaleX: 1.06, scaleY: 0.86, svgOrigin: '0 12', duration: 0.1 })
    .to(plate, {
      y: -height,
      rotation: tilt,
      scaleX: 0.97,
      scaleY: 1.06,
      duration: 0.22,
      ease: 'power2.out',
    })
    .to(plate, { y: 0, rotation: 0, scaleX: 1, scaleY: 1, duration: 0.18, ease: 'power2.in' })
    .to(plate, { scaleX: 1.05, scaleY: 0.88, duration: 0.07 })
    .to(plate, { scaleX: 1, scaleY: 1, duration: 0.45, ease: 'elastic.out(1, 0.45)' });
}
