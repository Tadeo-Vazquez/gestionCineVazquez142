import { Component, effect, input, signal } from '@angular/core';

const MINIMUM_DISPLAY_TIME = 2000;

@Component({
  imports: [],
  selector: 'app-confirm-modal',
  styleUrl: './confirm-modal.css',
  templateUrl: './confirm-modal.html',
})
export class ConfirmModal {
  readonly visible = input(false);
  readonly message = input('Cargando...');
  readonly displayed = signal(false);

  private displayStartedAt = 0;

  constructor() {
    effect((onCleanup) => {
      const shouldDisplay = this.visible();

      if (shouldDisplay) {
        this.displayStartedAt = Date.now();
        this.displayed.set(true);
        return;
      }

      const elapsed = Date.now() - this.displayStartedAt;
      const remainingTime = Math.max(0, MINIMUM_DISPLAY_TIME - elapsed);
      const timeoutId = setTimeout(() => this.displayed.set(false), remainingTime);

      onCleanup(() => clearTimeout(timeoutId));
    });
  }

  startSpinner(event: Event): void {
    const video = event.target as HTMLVideoElement;
    video.playbackRate = 3;
    video.currentTime = 0;
    void video.play().catch(() => undefined);
  }
}
