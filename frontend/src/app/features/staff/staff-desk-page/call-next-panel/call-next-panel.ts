import { Component, computed, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { isolateText } from '../../../../core/translations/isolate-text';

@Component({
  selector: 'app-call-next-panel',
  imports: [TranslocoPipe],
  templateUrl: './call-next-panel.html',
  styleUrl: './call-next-panel.scss',
})
export class CallNextPanel {
  readonly canCallNext = input.required<boolean>();
  readonly isCalling = input(false);
  readonly waitingCount = input<number | null>(null);
  readonly serviceName = input('');
  readonly callNextRequested = output<void>();

  protected readonly waitingCountParameters = computed(() => ({
    count: this.waitingCount() ?? 0,
    serviceName: isolateText(this.serviceName()),
  }));
}
