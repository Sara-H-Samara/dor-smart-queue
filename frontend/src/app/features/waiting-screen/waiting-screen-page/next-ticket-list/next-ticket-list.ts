import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { NextTicketOnScreen } from '../../../../core/models/waiting-room.model';
import { CatalogDisplayNamePipe } from '../../../../core/translations/catalog-display-name.pipe';

@Component({
  selector: 'app-next-ticket-list',
  imports: [CatalogDisplayNamePipe, TranslocoPipe],
  templateUrl: './next-ticket-list.html',
  styleUrl: './next-ticket-list.scss',
})
export class NextTicketList {
  readonly nextTickets = input.required<NextTicketOnScreen[]>();
  readonly moreWaitingCount = input.required<number>();
}
