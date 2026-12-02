import { gsap } from 'gsap';

// Width of the left setting's drawing, the unit the hand and card travel in
const SETTING_WIDTH = 520;
// The pinch point, as a share of the hand layers and of the card box, so both turn about it
const HAND_ORIGIN = '21.15% 45.6%';
const CARD_ORIGIN = '37.3% -0.75%';
// Share of the left setting that must be on screen before the hand sets off
const IN_VIEW = 0.6;
// Everything the sequence writes; clearing it leaves card and hand as the template has them
const REST = 'transform,transformOrigin,opacity,visibility';

export interface HandEvents {
  // The hand has set off
  started: () => void;
  // The card touches the table
  paper: () => void;
  // The card is at rest and can be clicked
  placed: () => void;
}

// Keeps the card off the table until the other pieces have landed (`wait` seconds) and its spot
// is on screen, then has the hand bring it in, once. Call inside a motion build so a revert
// undoes it; returns the teardown for the observer
export function armHandIntro(scene: HTMLElement, wait: number, events: HandEvents): () => void {
  const find = <T extends Element>(selector: string) => scene.querySelector<T>(selector)!;
  const setting = find<HTMLElement>('[data-setting="left"]');
  const card = find<HTMLElement>('[data-item="card"]');
  const shadow = find<HTMLElement>('[data-item="card"] [data-shadow]');
  const hands = Array.from(scene.querySelectorAll<HTMLElement>('[data-hand]'));
  const handShadow = find<SVGPathElement>('[data-hand-shadow]');

  const tl = handTimeline({ setting, card, shadow, hands, handShadow }, events);
  gsap.set(card, { autoAlpha: 0 });

  let waited = false;
  // Without IntersectionObserver there is no way to ask, so the card counts as in view
  let inView = typeof IntersectionObserver === 'undefined';
  let started = false;
  let observer: IntersectionObserver | undefined;
  const tryStart = () => {
    if (started || !waited || !inView) return;
    started = true;
    observer?.disconnect();
    events.started();
    tl.play();
  };

  if (typeof IntersectionObserver !== 'undefined') {
    observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1];
        // Slightly under the threshold, since the reported ratio can round down at the crossing
        inView = !!entry?.isIntersecting && entry.intersectionRatio >= IN_VIEW - 0.01;
        tryStart();
      },
      { threshold: IN_VIEW },
    );
    observer.observe(setting);
  }
  gsap.delayedCall(wait, () => {
    waited = true;
    tryStart();
  });

  return () => {
    observer?.disconnect();
    // A revert mid-flight must still leave the card on the table and the hand hidden
    gsap.set([card, shadow, ...hands, handShadow], { clearProps: REST });
  };
}

interface HandParts {
  setting: HTMLElement;
  card: HTMLElement;
  shadow: HTMLElement;
  hands: HTMLElement[];
  handShadow: SVGPathElement;
}

// About 2.4 s: carry the card in from the upper left, lower it, let go and withdraw
function handTimeline(parts: HandParts, events: HandEvents): gsap.core.Timeline {
  const { setting, card, shadow, hands, handShadow } = parts;
  // Pixels per drawing unit, read when the tween starts so it matches the current layout
  const unit = () => setting.offsetWidth / SETTING_WIDTH;
  // Off to the upper left and slightly tilted
  const away = { x: () => -430 * unit(), y: () => -260 * unit() };

  const tl = gsap.timeline({ paused: true });
  tl.set(shadow, { opacity: 0 }, 0);

  // Hand and card travel as one: to a hover just above the spot, then gently down
  const held: [HTMLElement | HTMLElement[], string][] = [
    [card, CARD_ORIGIN],
    [hands, HAND_ORIGIN],
  ];
  held.forEach(([target, transformOrigin]) =>
    tl
      .fromTo(
        target,
        { ...away, rotation: -14, autoAlpha: 1, transformOrigin },
        {
          x: 0,
          y: () => -34 * unit(),
          rotation: -4,
          autoAlpha: 1,
          transformOrigin,
          duration: 1,
          ease: 'power2.out',
          immediateRender: false,
        },
        0,
      )
      .to(target, { y: 0, rotation: 0, duration: 0.45, ease: 'sine.inOut' }, 1),
  );

  tl.fromTo(
    shadow,
    { scale: 0.4, opacity: 0, transformOrigin: '50% 50%' },
    { scale: 1, opacity: 1, duration: 0.45, ease: 'power2.out', immediateRender: false },
    1.35,
  )
    // Touchdown: the paper sounds, the card gives a small squash and the hand dips with it
    .call(events.paper, [], 1.45)
    .to(card, { scaleX: 1.035, scaleY: 0.94, transformOrigin: '50% 100%', duration: 0.1 }, 1.45)
    .to(hands, { y: () => 8 * unit(), duration: 0.1 }, 1.45)
    .to(card, { scaleX: 1, scaleY: 1, duration: 0.45, ease: 'elastic.out(1, 0.45)' }, 1.55)
    .to(hands, { y: 0, duration: 0.2, ease: 'sine.out' }, 1.55)
    // Let go: the whole hand lifts straight off the card, leaving its shadow behind
    .to(hands, { y: () => -22 * unit(), duration: 0.26, ease: 'sine.inOut' }, 1.72)
    .to(handShadow, { opacity: 0, duration: 0.2 }, 1.72)
    // Back the way it came
    .to(hands, { ...away, rotation: -10, duration: 0.55, ease: 'power2.in' }, 1.98)
    .set([card, shadow], { clearProps: REST }, 2.1)
    .call(events.placed, [], 2.1)
    .set([...hands, handShadow], { clearProps: REST });

  return tl;
}
