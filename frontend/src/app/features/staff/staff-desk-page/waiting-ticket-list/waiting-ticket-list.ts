import { Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

import { WaitingTicket } from '../../../../core/models/staff-desk.model';
import { CatalogDisplayNamePipe } from '../../../../core/translations/catalog-display-name.pipe';

@Component({
  selector: 'app-waiting-ticket-list',
  imports: [CatalogDisplayNamePipe, TranslocoPipe],
  templateUrl: './waiting-ticket-list.html',
  styleUrl: './waiting-ticket-list.scss',
})
export class WaitingTicketList {
  readonly tickets = input.required<WaitingTicket[]>();
  readonly serviceName = input.required<string>();
}
