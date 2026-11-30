import { gsap } from 'gsap';

// Seconds until the first opening, between openings, and how long one lasts
const FIRST_OPEN = 3;
const GAP_MIN = 5;
const GAP_MAX = 8;
const OPEN_MIN = 3;
const OPEN_MAX = 5;
// Pointer stillness that lets her close once past OPEN_MIN
const STILL = 1.5;
// Retry delay while another face has replaced her eyes
const RETRY = 1;
// Seconds between blinks while open, and each half of a blink
const BLINK_MIN = 1.8;
const BLINK_MAX = 3.2;
const BLINK_HALF = 0.09;
// Farthest the irises travel from centre (SVG units) while staying inside the whites
export const GAZE_X = 3.2;
export const GAZE_Y = 2.4;
// Pointer distance (px) for full travel, and how quickly the irises catch up
const GAZE_REACH = 220;
const FOLLOW_RATE = 12;
// Eyelids: the SVG line the eyeball folds into, the upper lid's drop and the thinnest eyeball
const LID_LINE = 85.3;
const LID_DROP = 7;
const SHUT = 0.02;

// Lent by the host's motion loop, so its pause and cleanup cover the routine too
export interface Playback {
  track<T extends gsap.core.Animation>(anim: T): T;
  untrack(anim: gsap.core.Animation | undefined): void;
  paused(): boolean;
}

export interface EyeRoutine {
  // True while the host shows another face; false hands the eyes back
  hold(on: boolean): void;
  stop(): void;
}

// Iris offset toward a pointer dx, dy pixels from her eyes, kept within an ellipse of travel
export function gazeOffset(dx: number, dy: number): { x: number; y: number } {
  const span = Math.max(Math.hypot(dx, dy), GAZE_REACH);
  return { x: (dx / span) * GAZE_X, y: (dy / span) * GAZE_Y };
}

// The elements one opening animates; undefined when the mascot has no open eyes right now
function findEyes(root: HTMLElement) {
  const open = root.querySelector<SVGGElement>('[data-part="open-eyes"]');
  if (!open) return undefined;
  const parts = (name: string) =>
    Array.from(open.querySelectorAll<SVGGElement>(`[data-part="${name}"]`));
  return {
    open,
    closed: root.querySelector<SVGGElement>('[data-part="closed-eyes"]'),
    balls: parts('eyeball'),
    lids: parts('lid'),
    irises: parts('iris'),
    // Blush shown with the open eyes
    faces: parts('open-face'),
  };
}

// Idle routine: she opens her eyes now and then, blinks, and watches the mouse (or glances
// side to side without one). greet is tried on each tick of an opening until it returns true,
// so the host can add body language. Browser only, and only while motion is allowed.
export function createEyeRoutine(
  root: HTMLElement,
  playback: Playback,
  greet: () => boolean = () => true,
): EyeRoutine {
  // Lid openness (0 shut to 1 open), blush opacity (blinks leave it alone) and iris offset
  const pose = { lid: 0, face: 0, x: 0, y: 0 };
  const pointer = { x: 0, y: 0 };
  let aim = { x: 0, y: 0 };
  // Set from the moment she opens until her eyes are closed again
  let eyes: ReturnType<typeof findEyes>;
  // The opening in progress
  let session: gsap.core.Timeline | undefined;
  // The wait for the next opening, or the lids closing
  let step: gsap.core.Animation | undefined;
  let frame: number | undefined;
  let held = false;
  // Whether this opening's greet has happened
  let greeted = false;
  // Session times of the last pointer movement and the last tick
  let movedAt = 0;
  let tickedAt = 0;

  // Writes the pose to the SVG: eyeballs fold toward the lid line as the upper lids drop
  function apply(): void {
    if (!eyes) return;
    const ball = Math.max(pose.lid, SHUT);
    const fold = `translate(0 ${(LID_LINE * (1 - ball)).toFixed(3)}) scale(1 ${ball.toFixed(3)})`;
    const drop = `translate(0 ${(LID_DROP * (1 - pose.lid)).toFixed(3)})`;
    const look = `translate(${pose.x.toFixed(3)} ${pose.y.toFixed(3)})`;
    eyes.balls.forEach((el) => el.setAttribute('transform', fold));
    eyes.lids.forEach((el) => el.setAttribute('transform', drop));
    eyes.irises.forEach((el) => el.setAttribute('transform', look));
    eyes.faces.forEach((el) => el.setAttribute('opacity', pose.face.toFixed(3)));
  }

  function schedule(secs: number): void {
    playback.untrack(step);
    step = playback.track(gsap.delayedCall(secs, open));
  }

  const gap = () => gsap.utils.random(GAP_MIN, GAP_MAX);

  function open(): void {
    eyes = findEyes(root);
    if (!eyes) {
      schedule(RETRY);
      return;
    }
    const mouse = window.matchMedia('(pointer: fine)').matches;
    Object.assign(pose, { lid: 0, face: 0, x: 0, y: 0 });
    aim = { x: 0, y: 0 };
    movedAt = tickedAt = 0;
    greeted = false;
    apply();
    // Inherit rather than visible, so the eyes stay hidden whenever her host is
    eyes.open.style.visibility = 'inherit';
    if (eyes.closed) eyes.closed.style.visibility = 'hidden';
    session = playback.track(buildSession(mouse));
    if (mouse) window.addEventListener('pointermove', onMove, { passive: true });
  }

  // One opening, up to the cap: lids rise, blinks follow, and touch screens get two glances
  function buildSession(mouse: boolean): gsap.core.Timeline {
    const timeline: gsap.core.Timeline = gsap.timeline({
      onUpdate: () => watch(timeline.time(), mouse),
      onComplete: close,
    });
    // An empty tween holds the timeline open until the cap
    timeline
      .to({}, { duration: OPEN_MAX }, 0)
      .to(pose, { lid: 1, face: 1, duration: 0.26, ease: 'power2.out' }, 0);
    const blink = { lid: 0, duration: BLINK_HALF, ease: 'power1.inOut', yoyo: true, repeat: 1 };
    const nextBlink = () => gsap.utils.random(BLINK_MIN, BLINK_MAX);
    // A fresh copy each time, since GSAP writes into the vars it is given
    for (let at = nextBlink(); at < OPEN_MAX - 0.5; at += nextBlink()) {
      timeline.to(pose, { ...blink }, at);
    }
    if (!mouse) {
      const glance = { duration: 0.3, ease: 'power2.inOut' };
      timeline
        .to(pose, { ...glance, x: -GAZE_X }, 0.35)
        .to(pose, { ...glance, x: GAZE_X }, 1.3)
        .to(pose, { ...glance, x: 0 }, 2.4);
    }
    return timeline;
  }

  // Every tick of an opening: ease the irises, then close once the pointer has rested
  function watch(now: number, mouse: boolean): void {
    if (mouse) {
      const ease = 1 - Math.exp(-FOLLOW_RATE * (now - tickedAt));
      pose.x += (aim.x - pose.x) * ease;
      pose.y += (aim.y - pose.y) * ease;
    }
    tickedAt = now;
    apply();
    greeted ||= greet();
    if (now >= OPEN_MIN && now - movedAt >= STILL) close();
  }

  function onMove(e: PointerEvent): void {
    if (e.pointerType === 'touch' || playback.paused()) return;
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    frame ??= requestAnimationFrame(look);
  }

  // One measurement per animation frame, however many pointer events arrived
  function look(): void {
    frame = undefined;
    if (!eyes || !session || playback.paused()) return;
    const box = eyes.open.getBoundingClientRect();
    aim = gazeOffset(
      pointer.x - (box.left + box.width / 2),
      pointer.y - (box.top + box.height / 2),
    );
    movedAt = session.time();
  }

  // Stops watching the pointer and drops the opening's timeline
  function endSession(): void {
    window.removeEventListener('pointermove', onMove);
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
    playback.untrack(session);
    session = undefined;
  }

  function close(): void {
    if (!session) return;
    endSession();
    const closing = gsap.timeline({
      onUpdate: apply,
      onComplete: () => {
        reset();
        schedule(gap());
      },
    });
    // The blush leaves just before the lids meet, as in the wow exit
    closing
      .to(pose, { lid: 0, duration: 0.2, ease: 'power2.in' }, 0)
      .to(pose, { face: 0, duration: 0.12, ease: 'power1.in' }, 0);
    step = playback.track(closing);
  }

  // Back to the template's own closed eyes
  function reset(): void {
    if (!eyes) return;
    eyes.open.style.visibility = '';
    if (eyes.closed) eyes.closed.style.visibility = '';
    [...eyes.balls, ...eyes.lids, ...eyes.irises].forEach((el) => el.removeAttribute('transform'));
    eyes.faces.forEach((el) => el.removeAttribute('opacity'));
    eyes = undefined;
  }

  // Drops everything at once, with no closing animation
  function cancel(): void {
    endSession();
    playback.untrack(step);
    reset();
  }

  schedule(FIRST_OPEN);

  return {
    hold(on: boolean): void {
      if (on === held) return;
      held = on;
      if (on) cancel();
      else schedule(gap());
    },
    stop: cancel,
  };
}
