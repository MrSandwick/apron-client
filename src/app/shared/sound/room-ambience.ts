// The reservations room sound: a recording of restaurant chatter, looped quietly under the page

// Relative, so it follows the app's base href; the file's ends are crossfaded so it loops cleanly
export const ROOM_URL = 'audio/restaurant-ambience.mp3';
// Kept well down: the recording sits under the page rather than filling it
export const ROOM_LEVEL = 0.25;
const FADE_IN = 1.5;

// Fetches and decodes the recording once per AudioContext and starts loops of it
export class RoomAmbience {
  private buffer: Promise<AudioBuffer> | null = null;

  constructor(private readonly ctx: AudioContext) {}

  // Starts once the recording has loaded; stop() fades out over the given seconds
  start(): { stop: (fade: number) => void } {
    const ctx = this.ctx;
    const output = ctx.createGain();
    output.gain.setValueAtTime(0, ctx.currentTime);
    output.connect(ctx.destination);

    let source: AudioBufferSourceNode | null = null;
    let stopped = false;
    const dispose = () => {
      source?.disconnect();
      output.disconnect();
    };

    this.load()
      .then((buffer) => {
        // Switched off while the file was still on its way
        if (stopped) return;
        const t = ctx.currentTime;
        source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(output);
        output.gain.setValueAtTime(0, t);
        output.gain.linearRampToValueAtTime(ROOM_LEVEL, t + FADE_IN);
        source.start(t);
      })
      // A missing or undecodable file leaves the page silent
      .catch(() => undefined);

    return {
      stop: (fade: number) => {
        stopped = true;
        if (!source) {
          dispose();
          return;
        }
        try {
          const now = ctx.currentTime;
          output.gain.cancelScheduledValues(now);
          output.gain.setValueAtTime(output.gain.value, now);
          output.gain.linearRampToValueAtTime(0, now + fade);
          source.onended = dispose;
          source.stop(now + fade + 0.02);
        } catch {
          dispose();
        }
      },
    };
  }

  private load(): Promise<AudioBuffer> {
    this.buffer ??= fetch(ROOM_URL)
      .then((response) => {
        if (!response.ok) throw new Error(`${ROOM_URL}: ${response.status}`);
        return response.arrayBuffer();
      })
      .then((data) => this.ctx.decodeAudioData(data))
      .catch((error: unknown) => {
        // Forget the failure so the next start tries again
        this.buffer = null;
        throw error;
      });
    return this.buffer;
  }
}
