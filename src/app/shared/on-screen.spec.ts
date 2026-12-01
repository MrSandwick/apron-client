import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OnScreen } from './on-screen';

@Component({
  imports: [OnScreen],
  template: `<div appOnScreen data-testid="block">Hello</div>`,
})
class Host {}

// Minimal IntersectionObserver that lets a test fire the callback by hand
class FakeObserver {
  static last?: FakeObserver;
  disconnected = false;
  constructor(private readonly callback: (entries: { isIntersecting: boolean }[]) => void) {
    FakeObserver.last = this;
  }
  observe(): void {}
  disconnect(): void {
    this.disconnected = true;
  }
  fire(...states: boolean[]): void {
    this.callback(states.map((isIntersecting) => ({ isIntersecting })));
  }
}

describe('OnScreen', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    FakeObserver.last = undefined;
  });

  async function render() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    const block = fixture.nativeElement.querySelector('[data-testid="block"]') as HTMLElement;
    return { fixture, block };
  }

  // Without an observer (SSR, jsdom) the block is left alone
  it('sets no attribute without IntersectionObserver', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { block } = await render();
    expect(block.hasAttribute('data-onscreen')).toBe(false);
  });

  // The attribute follows the observer, using the newest entry
  it('mirrors visibility in data-onscreen', async () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const { block } = await render();
    FakeObserver.last?.fire(true);
    expect(block.getAttribute('data-onscreen')).toBe('true');
    FakeObserver.last?.fire(true, false);
    expect(block.getAttribute('data-onscreen')).toBe('false');
  });

  // Leaving the page releases the observer
  it('disconnects when destroyed', async () => {
    vi.stubGlobal('IntersectionObserver', FakeObserver);
    const { fixture } = await render();
    expect(FakeObserver.last?.disconnected).toBe(false);
    fixture.destroy();
    expect(FakeObserver.last?.disconnected).toBe(true);
  });
});
