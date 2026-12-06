import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { CounterOnScreen } from '../../../../core/models/waiting-room.model';

@Component({
  selector: 'app-counter-tile',
  imports: [TranslocoPipe],
  templateUrl: './counter-tile.html',
  styleUrl: './counter-tile.scss',
})
export class CounterTile {
  readonly counter = input.required<CounterOnScreen>();
}
