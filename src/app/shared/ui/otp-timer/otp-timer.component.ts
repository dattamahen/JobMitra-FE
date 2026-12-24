import {
  Component, ChangeDetectionStrategy, input, output,
  signal, computed, effect, OnDestroy, inject, DestroyRef,
} from '@angular/core';

@Component({
  selector: 'app-ui-otp-timer',
  templateUrl: './otp-timer.component.html',
  styleUrl: './otp-timer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiOtpTimerComponent implements OnDestroy {
  /** Maximum countdown seconds. Default 120. */
  maxSeconds = input<number>(120);

  /** Emits when countdown reaches zero. */
  expired = output<void>();

  readonly secondsLeft = signal(0);

  readonly display = computed(() => {
    const s = this.secondsLeft();
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m}:${sec.toString().padStart(2, '0')}`;
  });

  readonly isExpired = computed(() => this.secondsLeft() === 0);

  readonly progressPct = computed(() =>
    Math.round((this.secondsLeft() / this.maxSeconds()) * 100)
  );

  private _interval: ReturnType<typeof setInterval> | null = null;
  private destroyRef = inject(DestroyRef);

  constructor() {
    effect(() => {
      this.start(this.maxSeconds());
    });
    this.destroyRef.onDestroy(() => this._clear());
  }

  /** Call this to restart the timer (e.g. on OTP resend). */
  start(seconds = this.maxSeconds()): void {
    this._clear();
    this.secondsLeft.set(seconds);
    this._interval = setInterval(() => {
      this.secondsLeft.update(s => {
        if (s <= 1) {
          this._clear();
          this.expired.emit();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
  }

  ngOnDestroy(): void {
    this._clear();
  }

  private _clear(): void {
    if (this._interval !== null) {
      clearInterval(this._interval);
      this._interval = null;
    }
  }
}
