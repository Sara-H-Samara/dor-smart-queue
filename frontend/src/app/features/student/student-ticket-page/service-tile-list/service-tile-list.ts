import { Component, input, output } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { ActiveService } from '../../../../core/models/active-service.model';
import { CatalogDisplayNamePipe } from '../../../../core/translations/catalog-display-name.pipe';

@Component({
  selector: 'app-service-tile-list',
  imports: [CatalogDisplayNamePipe, TranslocoPipe],
  templateUrl: './service-tile-list.html',
  styleUrl: './service-tile-list.scss',
})
export class ServiceTileList {
  readonly services = input.required<ActiveService[]>();
  readonly isTakingTicket = input(false);
  readonly serviceChosen = output<ActiveService>();

  protected chooseService(service: ActiveService): void {
    if (service.hasOpenCounter) {
      this.serviceChosen.emit(service);
    }
  }
}
