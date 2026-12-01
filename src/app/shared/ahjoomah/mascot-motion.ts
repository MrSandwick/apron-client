import { gsap } from 'gsap';
import { createEyeRoutine, EyeRoutine } from './mascot-eyes';

export interface MascotMotionOptions {
  idle?: boolean; // idle routines on/off (default true)
  nudgeTarget?: HTMLElement; // enables the Reserve nudge
  eyes?: boolean; // she opens her eyes now and then and watches the mouse (default false)
}

// Head tilt (degrees) for idle moves and eye openings
const TILT = 5;
// Seconds between idle routines, and the nudge cadence
const IDLE_MIN = 6;
const IDLE_MAX = 10;
// Odds for each idle round: a rare head tilt, a bowl offer, otherwise she just rests
const IDLE_TILT_ODDS = 0.15;
const IDLE_OFFER_ODDS = 0.5;
const NUDGE_FIRST = 4;
const NUDGE_EVERY = 8;
// How long a timer waits before retrying when another action is playing
const RETRY = 0.8;

// Inline props the wiggle may leave on the target, cleared so its own CSS takes over again
const TARGET_PROPS = 'transform,translate,rotate,scale,transition';

// Everything one mascot has running, so reactions can cancel each other and cleanup can
// kill whatever was created later from timers or host events
interface MascotState {
  root: HTMLElement;
  live: Set<gsap.core.Animation>;
  // The single action playing (idle move, nudge, squish or bonk); undefined when free
  action?: gsap.core.Timeline;
  paused: boolean;
  // Nudge target, so an interrupted wiggle can be snapped back
  target?: HTMLElement;
  stopNudge: () => void;
  // Runs beside the actions above, since it only moves her eyes
  eyes?: EyeRoutine;
}

const states = new WeakMap<HTMLElement, MascotState>();

function createState(root: HTMLElement): MascotState {
  const state: MascotState = { root, live: new Set(), paused: false, stopNudge: () => {} };
  states.set(root, state);
  return state;
}

// Reactions can fire before animateMascot (or after its cleanup); give them a bare state
function stateFor(root: HTMLElement): MascotState {
  return states.get(root) ?? createState(root);
}

// Registers an animation for pause/resume/cleanup and drops ones that already finished
function track<T extends gsap.core.Animation>(state: MascotState, anim: T): T {
  for (const a of state.live) if (a.totalProgress() >= 1) state.live.delete(a);
  state.live.add(anim);
  if (state.paused) anim.pause();
  return anim;
}

function untrack(state: MascotState, anim: gsap.core.Animation | undefined): void {
  if (!anim) return;
  anim.kill();
  state.live.delete(anim);
}

function part(root: HTMLElement, name: string): SVGGElement | null {
  return root.querySelector<SVGGElement>(`[data-part="${name}"]`);
}

// Runs `start` outside any gsap context. A matchMedia build keeps every animation made in it until
// revert, killed or not, and that includes everything a timer started there creates later
function outsideContext(start: () => void): void {
  // Undefined when no context is active, whatever the typings say
  const context = gsap.context() as gsap.Context | undefined;
  if (context) context.ignore(start);
  else start();
}

// Starts `build` as the one running action, cancelling whatever was playing
function runAction(
  state: MascotState,
  build: (tl: gsap.core.Timeline) => void,
): gsap.core.Timeline {
  if (state.action) {
    untrack(state, state.action);
    if (state.target) gsap.set(state.target, { clearProps: TARGET_PROPS });
  }
  const tl = gsap.timeline({
    onComplete: () => {
      if (state.action === tl) state.action = undefined;
    },
  });
  settle(state.root, tl);
  build(tl);
  state.action = tl;
  return track(state, tl);
}

// Eases any part an interrupted action left mid-move back to rest
function settle(root: HTMLElement, tl: gsap.core.Timeline): void {
  const svg = root.querySelector('svg');
  const hands = part(root, 'hands');
  const head = part(root, 'head');
  if (svg) tl.to(svg, { yPercent: 0, rotation: 0, duration: 0.1 }, 0);
  if (hands) tl.to(hands, { y: 0, rotation: 0, duration: 0.1 }, 0);
  // Only the tilt: the head's y belongs to the bob loop
  if (head) tl.to(head, { rotation: 0, duration: 0.1 }, 0);
}

// Two small lifts of the bowl, as if offering it, leaning slightly to one side
function plateOffer(root: HTMLElement, tl: gsap.core.Timeline, tilt = 2): void {
  const hands = part(root, 'hands');
  if (!hands) return;
  tl.to(hands, {
    y: -3,
    rotation: tilt,
    transformOrigin: '50% 50%',
    duration: 0.18,
    ease: 'sine.inOut',
    yoyo: true,
    repeat: 3,
  });
}

// Head tips one way, pauses, tips the other, then comes back upright
function headTilt(root: HTMLElement, tl: gsap.core.Timeline): void {
  const head = part(root, 'head');
  if (!head) return;
  tl.to(head, {
    rotation: -TILT,
    transformOrigin: '50% 100%',
    duration: 0.35,
    ease: 'power2.inOut',
  })
    .to(head, { rotation: TILT, duration: 0.5, ease: 'power2.inOut' }, '+=0.5')
    .to(head, { rotation: 0, duration: 0.35, ease: 'power2.inOut' }, '+=0.5');
}

// Idle life for a rendered <app-ahjoomah>: gentle bob, occasional idle moves, an optional
// nudge toward a target and optional eye opening. Only one body action plays at a time. Call
// it inside a whenMotionAllowed build and return its cleanup from that build.
export function animateMascot(root: HTMLElement, options: MascotMotionOptions = {}): () => void {
  const { idle = true, nudgeTarget, eyes = false } = options;
  // A previous run on the same root is replaced, not stacked
  states.get(root)?.eyes?.stop();
  states.get(root)?.live.forEach((a) => a.kill());
  const state = createState(root);
  state.target = nudgeTarget;

  const head = part(root, 'head');
  const lower = [part(root, 'body'), part(root, 'arms')].filter(
    (p): p is SVGGElement => p !== null,
  );

  // Bob: the head leads and the body follows a beat later, so she reads as alive, not sliding
  const bob = { y: -4, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1 };
  if (head) track(state, gsap.to(head, bob));
  if (lower.length) track(state, gsap.to(lower, { ...bob, y: -2, delay: 0.2 }));

  // Each timer reschedules itself; if another action is playing it retries shortly after
  const timer = (delay: () => number, fire: () => boolean) => {
    let call: gsap.core.Tween | undefined;
    const schedule = (secs: number) => {
      untrack(state, call);
      call = track(
        state,
        gsap.delayedCall(secs, () => schedule(!state.action && fire() ? delay() : RETRY)),
      );
    };
    return { schedule, stop: () => untrack(state, call) };
  };

  // Idle moves: she offers the bowl, and only now and then tilts her head
  const idleMoves = timer(
    () => gsap.utils.random(IDLE_MIN, IDLE_MAX),
    () => {
      const roll = Math.random();
      if (roll < IDLE_TILT_ODDS) runAction(state, (tl) => headTilt(root, tl));
      else if (roll < IDLE_TILT_ODDS + IDLE_OFFER_ODDS) {
        runAction(state, (tl) => plateOffer(root, tl));
      }
      return true;
    },
  );
  if (idle) outsideContext(() => idleMoves.schedule(gsap.utils.random(IDLE_MIN, IDLE_MAX)));

  // Nudge toward the target: lean the bowl its way, then give it a wiggle
  const nudgeEvents = ['pointerenter', 'focusin', 'click'] as const;
  const nudge = timer(
    () => NUDGE_EVERY,
    () => {
      if (!nudgeTarget) return true;
      const from = root.getBoundingClientRect();
      const to = nudgeTarget.getBoundingClientRect();
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const side = dx < 0 ? -1 : 1;
      runAction(state, (tl) => {
        plateOffer(root, tl, side * 4);
        // Switch off the target's CSS transition (btn-primary eases transform) so it doesn't lag each frame
        tl.set(nudgeTarget, { transition: 'none' }, '<');
        tl.to(
          nudgeTarget,
          {
            keyframes: { rotation: [0, -3, 3, -2, 0] },
            duration: 0.5,
            ease: 'sine.inOut',
            clearProps: TARGET_PROPS,
          },
          '<',
        );
      });
      return true;
    },
  );
  const endNudge = () => {
    nudge.stop();
    nudgeEvents.forEach((type) => nudgeTarget?.removeEventListener(type, endNudge));
  };
  state.stopNudge = endNudge;
  if (nudgeTarget) {
    nudgeEvents.forEach((type) => nudgeTarget.addEventListener(type, endNudge));
    outsideContext(() => nudge.schedule(NUDGE_FIRST));
  }

  if (eyes) {
    const playback = {
      track: <T extends gsap.core.Animation>(anim: T) => track(state, anim),
      untrack: (anim: gsap.core.Animation | undefined) => untrack(state, anim),
      paused: () => state.paused,
    };
    // She tilts her head as she looks, as soon as no other action is playing
    const greet = () => {
      if (state.action) return false;
      runAction(state, (tl) => headTilt(root, tl));
      return true;
    };
    outsideContext(() => (state.eyes = createEyeRoutine(root, playback, greet)));
  }

  // Freeze every timer and loop while she is off-screen or the tab is hidden
  let onScreen = true;
  const syncPaused = () => {
    const pause = !onScreen || document.hidden;
    if (pause === state.paused) return;
    state.paused = pause;
    state.live.forEach((a) => (pause ? a.pause() : a.resume()));
  };
  const observer =
    typeof IntersectionObserver === 'undefined'
      ? undefined
      : new IntersectionObserver(([entry]) => {
          onScreen = entry?.isIntersecting ?? true;
          syncPaused();
        });
  observer?.observe(root);
  document.addEventListener('visibilitychange', syncPaused);

  return () => {
    document.removeEventListener('visibilitychange', syncPaused);
    observer?.disconnect();
    endNudge();
    state.eyes?.stop();
    state.live.forEach((a) => a.kill());
    state.live.clear();
    state.action = undefined;
    if (states.get(root) === state) states.delete(root);
    const parts = [root.querySelector('svg'), head, part(root, 'hands')];
    const moved = [...parts, ...lower].filter((p) => p !== null);
    if (moved.length) gsap.set(moved, { clearProps: 'transform' });
    if (nudgeTarget) gsap.set(nudgeTarget, { clearProps: TARGET_PROPS });
  };
}

// Stops the Reserve nudge for good; hosts call it on the first tap on the mascot
export function stopNudge(root: HTMLElement): void {
  states.get(root)?.stopNudge();
}

// Closes her eyes and pauses the eye routine while the host shows another face, then hands
// the eyes back. Does nothing without a running routine.
export function holdEyes(root: HTMLElement, on: boolean): void {
  states.get(root)?.eyes?.hold(on);
}

// Reaction squish: squashes down then springs back up, anchored at her feet. Only call it
// while motion is allowed; it cancels any action or reaction already playing.
export function squish(root: HTMLElement): gsap.core.Timeline | undefined {
  const svg = root.querySelector('svg');
  if (!svg) return undefined;
  return runAction(stateFor(root), (tl) =>
    tl
      .to(svg, { scaleX: 1.08, scaleY: 0.9, transformOrigin: '50% 100%', duration: 0.12 }, 0)
      .to(svg, { scaleX: 0.96, scaleY: 1.06, duration: 0.14, ease: 'power2.out' })
      .to(svg, { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' }),
  );
}

// Tap reaction: she tosses the bowl up and hops, landing with a small squash. The host decides
// the mood; this only animates and cancels anything already playing.
export function bonk(root: HTMLElement): gsap.core.Timeline | undefined {
  const svg = root.querySelector('svg');
  if (!svg) return undefined;
  const hands = part(root, 'hands');
  return runAction(stateFor(root), (tl) => {
    // Bowl toss: a quick lift with a little tilt, then a springy recovery
    if (hands) {
      tl.to(hands, { y: -6, rotation: -6, transformOrigin: '50% 50%', duration: 0.08 }, 0).to(
        hands,
        { y: 0, rotation: 0, duration: 0.35, ease: 'back.out(3)' },
      );
    }
    // Hop of about 16 SVG units (of 260 tall), then land with a squash
    tl.to(
      svg,
      {
        yPercent: -6.2,
        scaleX: 0.97,
        scaleY: 1.04,
        transformOrigin: '50% 100%',
        duration: 0.22,
        ease: 'power2.out',
      },
      0.06,
    )
      .to(svg, { yPercent: 0, scaleX: 1, scaleY: 1, duration: 0.18, ease: 'power2.in' })
      .to(svg, { scaleX: 1.08, scaleY: 0.92, duration: 0.07, ease: 'power2.out' })
      .to(svg, { scaleX: 1, scaleY: 1, duration: 0.4, ease: 'elastic.out(1, 0.45)' });
  });
}
