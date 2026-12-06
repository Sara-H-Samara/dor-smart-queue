import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { CounterOnScreen } from '../../../../core/models/waiting-room.model';
import { CatalogDisplayNamePipe } from '../../../../core/translations/catalog-display-name.pipe';

@Component({
  selector: 'app-counter-tile',
  imports: [CatalogDisplayNamePipe, TranslocoPipe],
  templateUrl: './counter-tile.html',
  styleUrl: './counter-tile.scss',
})
export class CounterTile {
  readonly counter = input.required<CounterOnScreen>();
}
