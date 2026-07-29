export const LOOKAHEAD_MS = 25;
export const SCHEDULE_AHEAD_S = 0.1;

export class Scheduler {
  private timerId: number | null = null;
  private tick: () => void;

  constructor(tick: () => void) {
    this.tick = tick;
  }

  start(): void {
    if (this.timerId !== null) return;
    this.tick();
    this.timerId = window.setInterval(this.tick, LOOKAHEAD_MS);
  }

  stop(): void {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  get isRunning(): boolean {
    return this.timerId !== null;
  }
}
